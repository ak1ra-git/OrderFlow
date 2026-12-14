using OrderFlow.Domain.Enums;
using OrderFlow.Domain.Exceptions;

namespace OrderFlow.Domain.Entities;

public class Order
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public int OrderNumber { get; set; }
    public int DiningTableId { get; set; }
    public DiningTable DiningTable { get; set; } = null!;
    public int TableNumberSnapshot { get; set; }
    public string TableNameSnapshot { get; set; } = string.Empty;
    public TableArea TableAreaSnapshot { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public OrderStatus Status { get; set; } = OrderStatus.Recebido;
    public PaymentStatus PaymentStatus { get; set; } = PaymentStatus.Pendente;
    public PaymentMethod? PaymentMethod { get; set; }
    public ConsumptionType ConsumptionType { get; set; } = ConsumptionType.ComerNaHora;
    public decimal TotalAmount { get; set; }
    public string? CancellationReason { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ReadyAt { get; set; }
    public DateTimeOffset? FinalizedAt { get; set; }
    public DateTimeOffset? CanceledAt { get; set; }
    public DateTimeOffset? PaidAt { get; set; }

    public ICollection<OrderItem> Items { get; set; } = new List<OrderItem>();

    public void RecalculateTotal()
    {
        foreach (var item in Items)
        {
            item.RecalculateTotal();
        }
        TotalAmount = Items.Sum(i => i.TotalPrice);
    }

    public void UpdateStatus(OrderStatus newStatus, DateTimeOffset now)
    {
        if (Status == OrderStatus.Cancelado)
        {
            throw new DomainException("Pedidos cancelados não podem ter o status alterado.", 409);
        }

        if (newStatus == OrderStatus.Cancelado)
        {
            throw new DomainException("Use a ação de cancelamento informando o motivo.", 400);
        }

        Status = newStatus;
        UpdatedAt = now;

        if (newStatus == OrderStatus.Pronto && ReadyAt is null)
        {
            ReadyAt = now;
        }
        else if (newStatus == OrderStatus.Finalizado)
        {
            ReadyAt ??= now;
            FinalizedAt ??= now;
        }
    }

    public void Cancel(string reason, DateTimeOffset now)
    {
        if (Status == OrderStatus.Cancelado)
        {
            throw new DomainException("Este pedido já está cancelado.", 409);
        }

        if (string.IsNullOrWhiteSpace(reason))
        {
            throw new DomainException("O motivo do cancelamento é obrigatório.", 400);
        }

        Status = OrderStatus.Cancelado;
        CancellationReason = reason.Trim();
        CanceledAt = now;
        UpdatedAt = now;
    }

    public void MarkAsPaid(DateTimeOffset now, PaymentMethod? paymentMethod = null)
    {
        if (Status == OrderStatus.Cancelado)
        {
            throw new DomainException("Não é possível registrar pagamento para um pedido cancelado.", 409);
        }

        PaymentStatus = PaymentStatus.Pago;
        PaymentMethod = paymentMethod ?? PaymentMethod ?? Enums.PaymentMethod.Pix;
        PaidAt ??= now;
        UpdatedAt = now;
    }

    public void MarkAsPendingPayment(DateTimeOffset now)
    {
        PaymentStatus = PaymentStatus.Pendente;
        PaidAt = null;
        UpdatedAt = now;
    }
}

public class OrderItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OrderId { get; set; }
    public Order Order { get; set; } = null!;
    public Guid ProductId { get; set; }
    public string ProductNameSnapshot { get; set; } = string.Empty;
    public decimal UnitPriceSnapshot { get; set; }
    public decimal UnitCostSnapshot { get; set; }
    public int Quantity { get; set; }
    public string? Notes { get; set; }
    public decimal TotalPrice { get; set; }
    public decimal TotalCost { get; set; }

    public ICollection<OrderItemCustomization> Customizations { get; set; } =
        new List<OrderItemCustomization>();

    public void RecalculateTotal()
    {
        if (Quantity <= 0)
        {
            throw new DomainException("A quantidade do item deve ser maior que zero.", 400);
        }

        var customizationsDelta = Customizations.Sum(c => c.PriceDeltaSnapshot);
        var unitWithCustomizations = Math.Max(0m, UnitPriceSnapshot + customizationsDelta);
        TotalPrice = unitWithCustomizations * Quantity;
        TotalCost = Math.Max(0m, UnitCostSnapshot) * Quantity;
    }
}

public class OrderItemCustomization
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OrderItemId { get; set; }
    public OrderItem OrderItem { get; set; } = null!;
    public Guid CustomizationOptionId { get; set; }
    public string GroupNameSnapshot { get; set; } = string.Empty;
    public string OptionNameSnapshot { get; set; } = string.Empty;
    public decimal PriceDeltaSnapshot { get; set; }
}
