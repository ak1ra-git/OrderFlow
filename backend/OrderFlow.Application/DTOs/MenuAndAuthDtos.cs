using OrderFlow.Domain.Enums;

namespace OrderFlow.Application.DTOs;

public record AdminLoginRequest(string Password);

public record ChangeAdminPasswordRequest(string CurrentPassword, string NewPassword);

public record AdminLoginResponse(string Token, DateTimeOffset ExpiresAt);

public record TableDto(int Id, int Number, string Name, TableArea Area, bool IsActive);

public record UpsertTableRequest(int Number, string Name, TableArea Area, bool IsActive);

public record CustomizationOptionDto(
    Guid Id,
    string Name,
    decimal PriceDelta,
    bool IsAvailable,
    int DisplayOrder);

public record CustomizationGroupDto(
    Guid Id,
    string Name,
    string? Description,
    bool IsRequired,
    int MinSelections,
    int MaxSelections,
    int DisplayOrder,
    bool IsActive,
    IReadOnlyList<CustomizationOptionDto> Options);

public record ProductDto(
    Guid Id,
    Guid CategoryId,
    string CategoryName,
    string Name,
    string? Description,
    decimal Price,
    decimal CostPrice,
    string? ImageUrl,
    bool IsAvailable,
    int DisplayOrder,
    IReadOnlyList<CustomizationGroupDto> CustomizationGroups);

public record CategoryDto(
    Guid Id,
    string Name,
    string? Description,
    int DisplayOrder,
    bool IsActive);

public record MenuResponseDto(
    IReadOnlyList<CategoryDto> Categories,
    IReadOnlyList<ProductDto> Products);

public record UpsertCategoryRequest(
    string Name,
    string? Description,
    int DisplayOrder,
    bool IsActive);

public record UpsertProductRequest(
    Guid CategoryId,
    string Name,
    string? Description,
    decimal Price,
    string? ImageUrl,
    bool IsAvailable,
    int DisplayOrder,
    IReadOnlyList<Guid> CustomizationGroupIds,
    decimal CostPrice = 0m);

public record UpsertCustomizationOptionRequest(
    Guid? Id,
    string Name,
    decimal PriceDelta,
    bool IsAvailable,
    int DisplayOrder);

public record UpsertCustomizationGroupRequest(
    string Name,
    string? Description,
    bool IsRequired,
    int MinSelections,
    int MaxSelections,
    int DisplayOrder,
    bool IsActive,
    IReadOnlyList<UpsertCustomizationOptionRequest> Options);
