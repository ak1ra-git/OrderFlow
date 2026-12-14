using OrderFlow.Domain.Enums;

namespace OrderFlow.Application.DTOs;

public record CreateOrderItemRequest(
    Guid ProductId,
    int Quantity,
    string? Notes,
    IReadOnlyList<Guid> CustomizationOptionIds);

public record CreateOrderRequest(
    int TableId,
    string CustomerName,
    string? Notes,
    IReadOnlyList<CreateOrderItemRequest> Items,
    PaymentMethod? PaymentMethod = null,
    ConsumptionType ConsumptionType = ConsumptionType.ComerNaHora);

public record UpdateOrderStatusRequest(OrderStatus Status);

public record CancelOrderRequest(string Reason);

public record UpdatePaymentStatusRequest(
    PaymentStatus PaymentStatus,
    PaymentMethod? PaymentMethod = null);

public record OrderItemCustomizationDto(
    Guid Id,
    Guid CustomizationOptionId,
    string GroupName,
    string OptionName,
    decimal PriceDelta);

public record OrderItemDto(
    Guid Id,
    Guid ProductId,
    string ProductName,
    decimal UnitPrice,
    decimal UnitCost,
    int Quantity,
    string? Notes,
    decimal TotalPrice,
    decimal TotalCost,
    IReadOnlyList<OrderItemCustomizationDto> Customizations);

public record OrderDto(
    Guid Id,
    int OrderNumber,
    int TableId,
    int TableNumber,
    string TableName,
    TableArea TableArea,
    string CustomerName,
    string? Notes,
    OrderStatus Status,
    PaymentStatus PaymentStatus,
    PaymentMethod? PaymentMethod,
    ConsumptionType ConsumptionType,
    decimal TotalAmount,
    string? CancellationReason,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    DateTimeOffset? ReadyAt,
    DateTimeOffset? FinalizedAt,
    DateTimeOffset? CanceledAt,
    DateTimeOffset? PaidAt,
    IReadOnlyList<OrderItemDto> Items);

public record TopProductDto(
    Guid ProductId,
    string ProductName,
    int TotalQuantity,
    decimal TotalRevenue);

public record LeastSellingProductDto(
    Guid ProductId,
    string ProductName,
    string CategoryName,
    int TotalQuantity,
    decimal TotalRevenue);

public record PaymentMethodBreakdownDto(
    PaymentMethod Method,
    int Count,
    decimal TotalAmount);

public record HourlyMetricDto(
    int Hour,
    int OrderCount,
    decimal Revenue);

public record PeriodComparisonDto(
    DateOnly PreviousFromDate,
    DateOnly PreviousToDate,
    decimal PreviousPaidRevenue,
    int PreviousValidOrders,
    decimal PreviousAverageTicket,
    decimal? RevenueDeltaPercent,
    decimal? OrdersDeltaPercent,
    decimal? TicketDeltaPercent);

public record ExpenseDto(
    Guid Id,
    string Description,
    string Category,
    decimal Amount,
    DateOnly ExpenseDate,
    string? Notes,
    DateTimeOffset CreatedAt);

public record UpsertExpenseRequest(
    string Description,
    string Category,
    decimal Amount,
    DateOnly ExpenseDate,
    string? Notes);

public record FinancialSummaryDto(
    DateOnly FromDate,
    DateOnly ToDate,
    decimal PaidRevenue,
    decimal PendingRevenue,
    decimal CanceledAmount,
    int TotalValidOrders,
    int PaidOrdersCount,
    int PendingPaymentOrdersCount,
    int CanceledOrdersCount,
    decimal AverageTicket,
    IReadOnlyList<TopProductDto> TopProducts,
    IReadOnlyList<LeastSellingProductDto> LeastSellingProducts,
    IReadOnlyList<PaymentMethodBreakdownDto> PaymentBreakdown,
    IReadOnlyList<HourlyMetricDto> HourlyMovement,
    PeriodComparisonDto Comparison,
    decimal EstimatedProductCost,
    decimal EstimatedGrossProfit,
    decimal TotalExpenses,
    decimal EstimatedNetProfit);
