using OrderFlow.Application.DTOs;

namespace OrderFlow.Application.Interfaces;

public interface IOrderRealtimeNotifier
{
    Task NotifyOrderCreatedAsync(OrderDto order, CancellationToken cancellationToken = default);
    Task NotifyOrderUpdatedAsync(OrderDto order, CancellationToken cancellationToken = default);
}

public interface IAdminAuthService
{
    AdminLoginResponse Login(string password);
}
