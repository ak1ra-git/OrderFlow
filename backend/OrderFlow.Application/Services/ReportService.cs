using Microsoft.EntityFrameworkCore;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Interfaces;
using OrderFlow.Domain.Enums;

namespace OrderFlow.Application.Services;

public class ReportService
{
    private readonly IOrderFlowDbContext _db;

    public ReportService(IOrderFlowDbContext db)
    {
        _db = db;
    }

    public async Task<FinancialSummaryDto> GetFinancialSummaryAsync(
        DateOnly? fromDate = null,
        DateOnly? toDate = null,
        int tzOffsetMinutes = -180,
        CancellationToken ct = default)
    {
        var offset = TimeSpan.FromMinutes(tzOffsetMinutes);
        var localNow = DateTimeOffset.UtcNow.ToOffset(offset);
        var today = DateOnly.FromDateTime(localNow.DateTime);

        var effectiveFrom = fromDate ?? today;
        var effectiveTo = toDate ?? effectiveFrom;
        if (effectiveTo < effectiveFrom)
        {
            (effectiveFrom, effectiveTo) = (effectiveTo, effectiveFrom);
        }

        var fromUtc = OrderService.ToUtcStartOfDay(effectiveFrom, tzOffsetMinutes);
        var toExclusiveUtc = OrderService.ToUtcStartOfDay(effectiveTo.AddDays(1), tzOffsetMinutes);

        var periodDays = effectiveTo.DayNumber - effectiveFrom.DayNumber + 1;
        var prevTo = effectiveFrom.AddDays(-1);
        var prevFrom = prevTo.AddDays(-(periodDays - 1));
        var prevFromUtc = OrderService.ToUtcStartOfDay(prevFrom, tzOffsetMinutes);

        var orders = await _db.Orders
            .AsNoTracking()
            .Include(o => o.Items)
            .Where(o => o.CreatedAt >= prevFromUtc && o.CreatedAt < toExclusiveUtc)
            .ToListAsync(ct);

        var currentOrders = orders
            .Where(o => o.CreatedAt >= fromUtc && o.CreatedAt < toExclusiveUtc)
            .ToList();
        var previousOrders = orders
            .Where(o => o.CreatedAt >= prevFromUtc && o.CreatedAt < fromUtc)
            .ToList();

        var validOrders = currentOrders.Where(o => o.Status != OrderStatus.Cancelado).ToList();
        var canceledOrders = currentOrders.Where(o => o.Status == OrderStatus.Cancelado).ToList();

        var paidOrders = validOrders.Where(o => o.PaymentStatus == PaymentStatus.Pago).ToList();
        var pendingOrders = validOrders.Where(o => o.PaymentStatus == PaymentStatus.Pendente).ToList();

        var paidRevenue = paidOrders.Sum(o => o.TotalAmount);
        var pendingRevenue = pendingOrders.Sum(o => o.TotalAmount);
        var canceledAmount = canceledOrders.Sum(o => o.TotalAmount);

        var averageTicket = paidOrders.Count > 0
            ? Math.Round(paidRevenue / paidOrders.Count, 2, MidpointRounding.AwayFromZero)
            : 0m;

        var salesByProduct = validOrders
            .SelectMany(o => o.Items)
            .GroupBy(i => new { i.ProductId, i.ProductNameSnapshot })
            .Select(g => new TopProductDto(
                g.Key.ProductId,
                g.Key.ProductNameSnapshot,
                g.Sum(x => x.Quantity),
                g.Sum(x => x.TotalPrice)))
            .ToList();

        var topProducts = salesByProduct
            .OrderByDescending(p => p.TotalQuantity)
            .ThenByDescending(p => p.TotalRevenue)
            .Take(10)
            .ToList();

        var allProducts = await _db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Where(p => p.IsAvailable)
            .ToListAsync(ct);

        var salesLookup = salesByProduct
            .GroupBy(s => s.ProductId)
            .ToDictionary(
                g => g.Key,
                g => (Qty: g.Sum(x => x.TotalQuantity), Rev: g.Sum(x => x.TotalRevenue)));

        var leastSellingProducts = allProducts
            .Select(p =>
            {
                var found = salesLookup.TryGetValue(p.Id, out var stats);
                return new LeastSellingProductDto(
                    p.Id,
                    p.Name,
                    p.Category?.Name ?? string.Empty,
                    found ? stats.Qty : 0,
                    found ? stats.Rev : 0m);
            })
            .OrderBy(p => p.TotalQuantity)
            .ThenBy(p => p.TotalRevenue)
            .ThenBy(p => p.ProductName)
            .Take(8)
            .ToList();

        var paymentBreakdown = Enum.GetValues<PaymentMethod>()
            .Select(method =>
            {
                var matching = paidOrders
                    .Where(o => (o.PaymentMethod ?? PaymentMethod.Pix) == method)
                    .ToList();
                return new PaymentMethodBreakdownDto(
                    method,
                    matching.Count,
                    matching.Sum(o => o.TotalAmount));
            })
            .ToList();

        var hourlyMovement = validOrders
            .GroupBy(o => o.CreatedAt.ToOffset(offset).Hour)
            .OrderBy(g => g.Key)
            .Select(g => new HourlyMetricDto(
                g.Key,
                g.Count(),
                g.Sum(o => o.TotalAmount)))
            .ToList();

        var prevValidOrders = previousOrders.Where(o => o.Status != OrderStatus.Cancelado).ToList();
        var prevPaidOrders = prevValidOrders.Where(o => o.PaymentStatus == PaymentStatus.Pago).ToList();
        var prevPaidRevenue = prevPaidOrders.Sum(o => o.TotalAmount);
        var prevAverageTicket = prevPaidOrders.Count > 0
            ? Math.Round(prevPaidRevenue / prevPaidOrders.Count, 2, MidpointRounding.AwayFromZero)
            : 0m;

        var comparison = new PeriodComparisonDto(
            prevFrom,
            prevTo,
            prevPaidRevenue,
            prevValidOrders.Count,
            prevAverageTicket,
            CalculateDeltaPercent(paidRevenue, prevPaidRevenue),
            CalculateDeltaPercent(validOrders.Count, prevValidOrders.Count),
            CalculateDeltaPercent(averageTicket, prevAverageTicket));

        var estimatedProductCost = paidOrders
            .SelectMany(o => o.Items)
            .Sum(i => i.TotalCost);

        var estimatedGrossProfit = paidRevenue - estimatedProductCost;

        var totalExpenses = await _db.Expenses
            .AsNoTracking()
            .Where(e => e.ExpenseDate >= effectiveFrom && e.ExpenseDate <= effectiveTo)
            .SumAsync(e => (decimal?)e.Amount, ct) ?? 0m;

        var estimatedNetProfit = estimatedGrossProfit - totalExpenses;

        return new FinancialSummaryDto(
            effectiveFrom,
            effectiveTo,
            paidRevenue,
            pendingRevenue,
            canceledAmount,
            validOrders.Count,
            paidOrders.Count,
            pendingOrders.Count,
            canceledOrders.Count,
            averageTicket,
            topProducts,
            leastSellingProducts,
            paymentBreakdown,
            hourlyMovement,
            comparison,
            estimatedProductCost,
            estimatedGrossProfit,
            totalExpenses,
            estimatedNetProfit);
    }

    private static decimal? CalculateDeltaPercent(decimal current, decimal previous)
    {
        if (previous == 0m)
        {
            return current == 0m ? null : 100m;
        }

        return Math.Round(((current - previous) / previous) * 100m, 1, MidpointRounding.AwayFromZero);
    }
}
