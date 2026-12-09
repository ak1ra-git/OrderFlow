using Microsoft.AspNetCore.SignalR;
using OrderFlow.API.Hubs;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Interfaces;

namespace OrderFlow.API.Services;

public class SignalROrderRealtimeNotifier : IOrderRealtimeNotifier
{
    private readonly IHubContext<OrdersHub> _hubContext;

    public SignalROrderRealtimeNotifier(IHubContext<OrdersHub> hubContext)
    {
        _hubContext = hubContext;
    }

    public Task NotifyOrderCreatedAsync(OrderDto order, CancellationToken cancellationToken = default)
    {
        return _hubContext.Clients.All.SendAsync("OrderCreated", order, cancellationToken);
    }

    public Task NotifyOrderUpdatedAsync(OrderDto order, CancellationToken cancellationToken = default)
    {
        return _hubContext.Clients.All.SendAsync("OrderUpdated", order, cancellationToken);
    }
}
