using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Services;
using OrderFlow.Domain.Enums;

namespace OrderFlow.API.Controllers;

[ApiController]
public class OrdersController : ControllerBase
{
    private readonly OrderService _orderService;

    public OrdersController(OrderService orderService)
    {
        _orderService = orderService;
    }

    [HttpPost("api/orders")]
    [AllowAnonymous]
    [EnableRateLimiting("CreateOrder")]
    public async Task<ActionResult<OrderDto>> CreateOrder(
        [FromBody] CreateOrderRequest request,
        CancellationToken ct)
    {
        var created = await _orderService.CreateOrderAsync(request, ct);
        return CreatedAtAction(nameof(GetOrderById), new { id = created.Id }, created);
    }

    [HttpGet("api/admin/orders")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<IReadOnlyList<OrderDto>>> GetOrders(
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        [FromQuery] OrderStatus? status,
        [FromQuery] PaymentStatus? paymentStatus,
        [FromQuery] PaymentMethod? paymentMethod,
        [FromQuery] int? tableId,
        [FromQuery] string? search,
        [FromQuery] int tzOffsetMinutes = -180,
        CancellationToken ct = default)
    {
        var orders = await _orderService.GetOrdersAsync(
            fromDate, toDate, status, paymentStatus, paymentMethod, tableId, search, tzOffsetMinutes, ct);
        return Ok(orders);
    }

    [HttpGet("api/admin/orders/export-csv")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> ExportOrdersCsv(
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        [FromQuery] OrderStatus? status,
        [FromQuery] PaymentStatus? paymentStatus,
        [FromQuery] PaymentMethod? paymentMethod,
        [FromQuery] int? tableId,
        [FromQuery] string? search,
        [FromQuery] int tzOffsetMinutes = -180,
        CancellationToken ct = default)
    {
        var csv = await _orderService.ExportOrdersCsvAsync(
            fromDate, toDate, status, paymentStatus, paymentMethod, tableId, search, tzOffsetMinutes, ct);
        var bom = new byte[] { 0xEF, 0xBB, 0xBF };
        var content = System.Text.Encoding.UTF8.GetBytes(csv);
        var bytes = bom.Concat(content).ToArray();
        var fileName = $"pedidos-orderflow-{DateTime.UtcNow:yyyy-MM-dd}.csv";
        return File(bytes, "text/csv; charset=utf-8", fileName);
    }

    [HttpGet("api/admin/orders/{id:guid}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<OrderDto>> GetOrderById(Guid id, CancellationToken ct)
    {
        return Ok(await _orderService.GetOrderByIdAsync(id, ct));
    }

    [HttpPatch("api/admin/orders/{id:guid}/status")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<OrderDto>> UpdateStatus(
        Guid id,
        [FromBody] UpdateOrderStatusRequest request,
        CancellationToken ct)
    {
        return Ok(await _orderService.UpdateOrderStatusAsync(id, request.Status, ct));
    }

    [HttpPost("api/admin/orders/{id:guid}/cancel")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<OrderDto>> CancelOrder(
        Guid id,
        [FromBody] CancelOrderRequest request,
        CancellationToken ct)
    {
        return Ok(await _orderService.CancelOrderAsync(id, request.Reason, ct));
    }

    [HttpPatch("api/admin/orders/{id:guid}/payment")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<OrderDto>> UpdatePaymentStatus(
        Guid id,
        [FromBody] UpdatePaymentStatusRequest request,
        CancellationToken ct)
    {
        return Ok(await _orderService.UpdatePaymentStatusAsync(
            id, request.PaymentStatus, request.PaymentMethod, ct));
    }
}
