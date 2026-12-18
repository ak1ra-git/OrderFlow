using Microsoft.EntityFrameworkCore;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Interfaces;
using OrderFlow.Domain.Entities;
using OrderFlow.Domain.Enums;
using OrderFlow.Domain.Exceptions;

namespace OrderFlow.Application.Services;

public class OrderService
{
    private readonly IOrderFlowDbContext _db;
    private readonly IOrderRealtimeNotifier _realtime;

    public OrderService(IOrderFlowDbContext db, IOrderRealtimeNotifier realtime)
    {
        _db = db;
        _realtime = realtime;
    }

    public async Task<OrderDto> CreateOrderAsync(CreateOrderRequest request, CancellationToken ct = default)
    {
        var storeSettings = await _db.StoreSettings
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == 1, ct);
        if (storeSettings is { IsAcceptingOrders: false })
        {
            throw new DomainException(
                "No momento os pedidos pelo cardápio digital estão pausados. Fale com o atendente.",
                409);
        }

        if (string.IsNullOrWhiteSpace(request.CustomerName))
        {
            throw new DomainException("O nome do cliente é obrigatório.", 400);
        }

        if (request.Items is null || request.Items.Count == 0)
        {
            throw new DomainException("O pedido precisa conter pelo menos um item.", 400);
        }

        var table = await _db.DiningTables
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == request.TableId && t.IsActive, ct)
            ?? throw new DomainException("Mesa selecionada não foi encontrada ou está inativa.", 400);

        var productIds = request.Items.Select(i => i.ProductId).Distinct().ToList();
        var products = await _db.Products
            .AsNoTracking()
            .Include(p => p.ProductCustomizationGroups)
                .ThenInclude(pcg => pcg.CustomizationGroup)
                    .ThenInclude(g => g.Options)
            .Where(p => productIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, ct);

        var now = DateTimeOffset.UtcNow;
        var lastOrderNumber = await _db.Orders.MaxAsync(o => (int?)o.OrderNumber, ct) ?? 0;

        var order = new Order
        {
            OrderNumber = lastOrderNumber + 1,
            DiningTableId = table.Id,
            TableNumberSnapshot = table.Number,
            TableNameSnapshot = table.Name,
            TableAreaSnapshot = table.Area,
            CustomerName = request.CustomerName.Trim(),
            Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim(),
            Status = OrderStatus.Recebido,
            PaymentStatus = PaymentStatus.Pendente,
            PaymentMethod = request.PaymentMethod,
            ConsumptionType = request.ConsumptionType,
            CreatedAt = now,
            UpdatedAt = now
        };

        foreach (var itemReq in request.Items)
        {
            if (itemReq.Quantity <= 0)
            {
                throw new DomainException("A quantidade de cada item deve ser maior que zero.", 400);
            }

            if (!products.TryGetValue(itemReq.ProductId, out var product) || !product.IsAvailable)
            {
                throw new DomainException("Um dos produtos selecionados não está disponível.", 400);
            }

            var activeGroups = product.ProductCustomizationGroups
                .Select(pcg => pcg.CustomizationGroup)
                .Where(g => g.IsActive)
                .ToList();

            var validOptionsById = activeGroups
                .SelectMany(g => g.Options.Where(o => o.IsAvailable).Select(o => (Group: g, Option: o)))
                .ToDictionary(x => x.Option.Id);

            var selectedOptionIds = (itemReq.CustomizationOptionIds ?? Array.Empty<Guid>())
                .Distinct()
                .ToList();

            var selectedPairs = new List<(CustomizationGroup Group, CustomizationOption Option)>();
            foreach (var optionId in selectedOptionIds)
            {
                if (!validOptionsById.TryGetValue(optionId, out var pair))
                {
                    throw new DomainException(
                        $"Opção de personalização inválida ou indisponível para '{product.Name}'.",
                        400);
                }

                selectedPairs.Add(pair);
            }

            foreach (var group in activeGroups)
            {
                var countInGroup = selectedPairs.Count(p => p.Group.Id == group.Id);
                var effectiveMin = group.IsRequired ? Math.Max(1, group.MinSelections) : group.MinSelections;

                if (countInGroup < effectiveMin)
                {
                    throw new DomainException(
                        $"Em '{product.Name}', selecione pelo menos {effectiveMin} opção(ões) em '{group.Name}'.",
                        400);
                }

                if (group.MaxSelections > 0 && countInGroup > group.MaxSelections)
                {
                    throw new DomainException(
                        $"Em '{product.Name}', selecione no máximo {group.MaxSelections} opção(ões) em '{group.Name}'.",
                        400);
                }
            }

            var orderItem = new OrderItem
            {
                OrderId = order.Id,
                ProductId = product.Id,
                ProductNameSnapshot = product.Name,
                UnitPriceSnapshot = product.Price,
                UnitCostSnapshot = product.CostPrice,
                Quantity = itemReq.Quantity,
                Notes = string.IsNullOrWhiteSpace(itemReq.Notes) ? null : itemReq.Notes.Trim()
            };

            foreach (var (group, option) in selectedPairs)
            {
                orderItem.Customizations.Add(new OrderItemCustomization
                {
                    OrderItemId = orderItem.Id,
                    CustomizationOptionId = option.Id,
                    GroupNameSnapshot = group.Name,
                    OptionNameSnapshot = option.Name,
                    PriceDeltaSnapshot = option.PriceDelta
                });
            }

            order.Items.Add(orderItem);
        }

        order.RecalculateTotal();

        _db.Orders.Add(order);

        const int maxOrderNumberAttempts = 5;
        for (var attempt = 1; ; attempt++)
        {
            try
            {
                await _db.SaveChangesAsync(ct);
                break;
            }
            catch (DbUpdateException ex) when (attempt < maxOrderNumberAttempts && IsOrderNumberConflict(ex))
            {
                var latestOrderNumber = await _db.Orders.MaxAsync(o => (int?)o.OrderNumber, ct) ?? order.OrderNumber;
                order.OrderNumber = Math.Max(order.OrderNumber, latestOrderNumber) + 1;
            }
        }

        var dto = OrderMapper.ToDto(order);
        await _realtime.NotifyOrderCreatedAsync(dto, ct);
        return dto;
    }

    private static bool IsOrderNumberConflict(DbUpdateException ex)
    {
        var details = ex.InnerException?.ToString() ?? ex.ToString();
        return details.Contains("OrderNumber", StringComparison.OrdinalIgnoreCase)
            || details.Contains("IX_orders_OrderNumber", StringComparison.OrdinalIgnoreCase);
    }

    public async Task<IReadOnlyList<OrderDto>> GetOrdersAsync(
        DateOnly? fromDate = null,
        DateOnly? toDate = null,
        OrderStatus? status = null,
        PaymentStatus? paymentStatus = null,
        PaymentMethod? paymentMethod = null,
        int? tableId = null,
        string? search = null,
        int tzOffsetMinutes = -180,
        CancellationToken ct = default)
    {
        var query = _db.Orders
            .AsNoTracking()
            .Include(o => o.Items)
                .ThenInclude(i => i.Customizations)
            .AsQueryable();

        if (fromDate.HasValue)
        {
            var fromUtc = ToUtcStartOfDay(fromDate.Value, tzOffsetMinutes);
            query = query.Where(o => o.CreatedAt >= fromUtc);
        }

        if (toDate.HasValue)
        {
            var toExclusiveUtc = ToUtcStartOfDay(toDate.Value.AddDays(1), tzOffsetMinutes);
            query = query.Where(o => o.CreatedAt < toExclusiveUtc);
        }

        if (status.HasValue)
        {
            query = query.Where(o => o.Status == status.Value);
        }

        if (paymentStatus.HasValue)
        {
            query = query.Where(o => o.PaymentStatus == paymentStatus.Value);
        }

        if (paymentMethod.HasValue)
        {
            query = query.Where(o => o.PaymentMethod == paymentMethod.Value);
        }

        if (tableId.HasValue)
        {
            query = query.Where(o => o.DiningTableId == tableId.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            var isNumber = int.TryParse(term.TrimStart('#'), out var orderNumber);
            query = query.Where(o =>
                o.CustomerName.ToLower().Contains(term) ||
                o.TableNameSnapshot.ToLower().Contains(term) ||
                (isNumber && o.OrderNumber == orderNumber));
        }

        var orders = await query
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync(ct);

        return orders.Select(OrderMapper.ToDto).ToList();
    }

    public async Task<string> ExportOrdersCsvAsync(
        DateOnly? fromDate = null,
        DateOnly? toDate = null,
        OrderStatus? status = null,
        PaymentStatus? paymentStatus = null,
        PaymentMethod? paymentMethod = null,
        int? tableId = null,
        string? search = null,
        int tzOffsetMinutes = -180,
        CancellationToken ct = default)
    {
        var orders = await GetOrdersAsync(
            fromDate, toDate, status, paymentStatus, paymentMethod, tableId, search, tzOffsetMinutes, ct);

        var offset = TimeSpan.FromMinutes(tzOffsetMinutes);
        var sb = new System.Text.StringBuilder();
        sb.AppendLine("Numero;DataHora;Mesa;Area;Cliente;TipoConsumo;Status;Pagamento;FormaPagamento;Total;Itens;Observacoes;MotivoCancelamento");

        foreach (var o in orders)
        {
            var localDate = o.CreatedAt.ToOffset(offset).ToString("dd/MM/yyyy HH:mm");
            var itemsSummary = string.Join(" | ", o.Items.Select(i =>
            {
                var customs = i.Customizations.Count > 0
                    ? $" ({string.Join(", ", i.Customizations.Select(c => c.OptionName))})"
                    : "";
                return $"{i.Quantity}x {i.ProductName}{customs}";
            }));

            var consumoLabel = o.ConsumptionType == ConsumptionType.ParaLevar
                ? "Para levar"
                : "Comer na hora";

            sb.AppendLine(string.Join(";",
                CsvEscape($"#{o.OrderNumber}"),
                CsvEscape(localDate),
                CsvEscape(o.TableName),
                CsvEscape(o.TableArea.ToString()),
                CsvEscape(o.CustomerName),
                CsvEscape(consumoLabel),
                CsvEscape(o.Status.ToString()),
                CsvEscape(o.PaymentStatus.ToString()),
                CsvEscape(o.PaymentMethod?.ToString() ?? ""),
                CsvEscape(o.TotalAmount.ToString("F2", System.Globalization.CultureInfo.InvariantCulture)),
                CsvEscape(itemsSummary),
                CsvEscape(o.Notes ?? ""),
                CsvEscape(o.CancellationReason ?? "")));
        }

        return sb.ToString();
    }

    private static string CsvEscape(string value)
    {
        var clean = value.Replace("\r", " ").Replace("\n", " ");
        if (clean.Contains(';') || clean.Contains('"'))
        {
            return $"\"{clean.Replace("\"", "\"\"")}\"";
        }
        return clean;
    }

    public async Task<OrderDto> GetOrderByIdAsync(Guid id, CancellationToken ct = default)
    {
        var order = await _db.Orders
            .AsNoTracking()
            .Include(o => o.Items)
                .ThenInclude(i => i.Customizations)
            .FirstOrDefaultAsync(o => o.Id == id, ct)
            ?? throw new DomainException("Pedido não encontrado.", 404);

        return OrderMapper.ToDto(order);
    }

    public async Task<OrderDto> UpdateOrderStatusAsync(Guid id, OrderStatus status, CancellationToken ct = default)
    {
        var order = await _db.Orders
            .Include(o => o.Items)
                .ThenInclude(i => i.Customizations)
            .FirstOrDefaultAsync(o => o.Id == id, ct)
            ?? throw new DomainException("Pedido não encontrado.", 404);

        order.UpdateStatus(status, DateTimeOffset.UtcNow);
        await _db.SaveChangesAsync(ct);

        var dto = OrderMapper.ToDto(order);
        await _realtime.NotifyOrderUpdatedAsync(dto, ct);
        return dto;
    }

    public async Task<OrderDto> CancelOrderAsync(Guid id, string reason, CancellationToken ct = default)
    {
        var order = await _db.Orders
            .Include(o => o.Items)
                .ThenInclude(i => i.Customizations)
            .FirstOrDefaultAsync(o => o.Id == id, ct)
            ?? throw new DomainException("Pedido não encontrado.", 404);

        order.Cancel(reason, DateTimeOffset.UtcNow);
        await _db.SaveChangesAsync(ct);

        var dto = OrderMapper.ToDto(order);
        await _realtime.NotifyOrderUpdatedAsync(dto, ct);
        return dto;
    }

    public async Task<OrderDto> UpdatePaymentStatusAsync(
        Guid id,
        PaymentStatus paymentStatus,
        PaymentMethod? paymentMethod = null,
        CancellationToken ct = default)
    {
        var order = await _db.Orders
            .Include(o => o.Items)
                .ThenInclude(i => i.Customizations)
            .FirstOrDefaultAsync(o => o.Id == id, ct)
            ?? throw new DomainException("Pedido não encontrado.", 404);

        var now = DateTimeOffset.UtcNow;
        if (paymentStatus == PaymentStatus.Pago)
        {
            order.MarkAsPaid(now, paymentMethod);
        }
        else
        {
            order.MarkAsPendingPayment(now);
        }

        await _db.SaveChangesAsync(ct);

        var dto = OrderMapper.ToDto(order);
        await _realtime.NotifyOrderUpdatedAsync(dto, ct);
        return dto;
    }

    internal static DateTimeOffset ToUtcStartOfDay(DateOnly date, int tzOffsetMinutes)
    {
        var offset = TimeSpan.FromMinutes(tzOffsetMinutes);
        var localMidnight = new DateTimeOffset(date.Year, date.Month, date.Day, 0, 0, 0, offset);
        return localMidnight.ToUniversalTime();
    }
}
