namespace OrderFlow.Application.DTOs;

public record StoreSettingsDto(
    string StoreName,
    string? Subtitle,
    bool IsAcceptingOrders,
    string ThemePreset,
    DateTimeOffset UpdatedAt);

public record UpdateStoreSettingsRequest(
    string StoreName,
    string? Subtitle,
    bool IsAcceptingOrders,
    string? ThemePreset = null);

public record ImageUploadResultDto(
    string Url,
    string Storage);

public record OrderFlowBackupDto(
    DateTimeOffset ExportedAt,
    StoreSettingsDto StoreSettings,
    IReadOnlyList<TableDto> Tables,
    IReadOnlyList<CategoryDto> Categories,
    IReadOnlyList<CustomizationGroupDto> CustomizationGroups,
    IReadOnlyList<ProductDto> Products,
    IReadOnlyList<OrderDto> Orders,
    IReadOnlyList<ExpenseDto> Expenses);
