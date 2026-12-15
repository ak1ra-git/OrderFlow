using OrderFlow.Application.DTOs;

namespace OrderFlow.Application.Interfaces;

public interface IOrderRealtimeNotifier
{
    Task NotifyOrderCreatedAsync(OrderDto order, CancellationToken cancellationToken = default);
    Task NotifyOrderUpdatedAsync(OrderDto order, CancellationToken cancellationToken = default);
}

public interface IAdminAuthService
{
    Task<AdminLoginResponse> LoginAsync(string password, CancellationToken ct = default);
    Task<AdminLoginResponse> ChangePasswordAsync(
        string currentPassword,
        string newPassword,
        CancellationToken ct = default);
}

public interface IImageStorageService
{
    Task<ImageUploadResultDto> UploadProductImageAsync(
        Stream fileStream,
        string fileName,
        string contentType,
        long length,
        CancellationToken ct = default);
}
