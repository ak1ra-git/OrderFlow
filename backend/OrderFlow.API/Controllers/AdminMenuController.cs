using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Services;

namespace OrderFlow.API.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "Admin")]
public class AdminMenuController : ControllerBase
{
    private readonly MenuService _menuService;

    public AdminMenuController(MenuService menuService)
    {
        _menuService = menuService;
    }

    [HttpGet("tables")]
    public async Task<ActionResult<IReadOnlyList<TableDto>>> GetTables(CancellationToken ct)
        => Ok(await _menuService.GetAllTablesAsync(ct));

    [HttpPost("tables")]
    public async Task<ActionResult<TableDto>> CreateTable(
        [FromBody] UpsertTableRequest request,
        CancellationToken ct)
    {
        var created = await _menuService.CreateTableAsync(request, ct);
        return Created($"/api/admin/tables/{created.Id}", created);
    }

    [HttpPut("tables/{id:int}")]
    public async Task<ActionResult<TableDto>> UpdateTable(
        int id,
        [FromBody] UpsertTableRequest request,
        CancellationToken ct)
        => Ok(await _menuService.UpdateTableAsync(id, request, ct));

    [HttpPatch("tables/{id:int}/toggle")]
    public async Task<ActionResult<TableDto>> ToggleTableActive(int id, CancellationToken ct)
        => Ok(await _menuService.ToggleTableActiveAsync(id, ct));

    [HttpDelete("tables/{id:int}")]
    public async Task<IActionResult> DeleteTable(int id, CancellationToken ct)
    {
        await _menuService.DeleteTableAsync(id, ct);
        return NoContent();
    }

    [HttpGet("categories")]
    public async Task<ActionResult<IReadOnlyList<CategoryDto>>> GetCategories(CancellationToken ct)
        => Ok(await _menuService.GetAllCategoriesAsync(ct));

    [HttpPost("categories")]
    public async Task<ActionResult<CategoryDto>> CreateCategory(
        [FromBody] UpsertCategoryRequest request,
        CancellationToken ct)
    {
        var created = await _menuService.CreateCategoryAsync(request, ct);
        return Created($"/api/admin/categories/{created.Id}", created);
    }

    [HttpPut("categories/{id:guid}")]
    public async Task<ActionResult<CategoryDto>> UpdateCategory(
        Guid id,
        [FromBody] UpsertCategoryRequest request,
        CancellationToken ct)
        => Ok(await _menuService.UpdateCategoryAsync(id, request, ct));

    [HttpDelete("categories/{id:guid}")]
    public async Task<IActionResult> DeleteCategory(Guid id, CancellationToken ct)
    {
        await _menuService.DeleteCategoryAsync(id, ct);
        return NoContent();
    }

    [HttpGet("products")]
    public async Task<ActionResult<IReadOnlyList<ProductDto>>> GetProducts(CancellationToken ct)
        => Ok(await _menuService.GetAllProductsAsync(ct));

    [HttpPost("products")]
    public async Task<ActionResult<ProductDto>> CreateProduct(
        [FromBody] UpsertProductRequest request,
        CancellationToken ct)
    {
        var created = await _menuService.CreateProductAsync(request, ct);
        return Created($"/api/admin/products/{created.Id}", created);
    }

    [HttpPut("products/{id:guid}")]
    public async Task<ActionResult<ProductDto>> UpdateProduct(
        Guid id,
        [FromBody] UpsertProductRequest request,
        CancellationToken ct)
        => Ok(await _menuService.UpdateProductAsync(id, request, ct));

    [HttpPatch("products/{id:guid}/availability")]
    public async Task<ActionResult<ProductDto>> ToggleProductAvailability(Guid id, CancellationToken ct)
        => Ok(await _menuService.ToggleProductAvailabilityAsync(id, ct));

    [HttpDelete("products/{id:guid}")]
    public async Task<IActionResult> DeleteProduct(Guid id, CancellationToken ct)
    {
        await _menuService.DeleteProductAsync(id, ct);
        return NoContent();
    }

    [HttpGet("customizations")]
    public async Task<ActionResult<IReadOnlyList<CustomizationGroupDto>>> GetCustomizations(CancellationToken ct)
        => Ok(await _menuService.GetAllCustomizationGroupsAsync(ct));

    [HttpPost("customizations")]
    public async Task<ActionResult<CustomizationGroupDto>> CreateCustomizationGroup(
        [FromBody] UpsertCustomizationGroupRequest request,
        CancellationToken ct)
    {
        var created = await _menuService.CreateCustomizationGroupAsync(request, ct);
        return Created($"/api/admin/customizations/{created.Id}", created);
    }

    [HttpPut("customizations/{id:guid}")]
    public async Task<ActionResult<CustomizationGroupDto>> UpdateCustomizationGroup(
        Guid id,
        [FromBody] UpsertCustomizationGroupRequest request,
        CancellationToken ct)
        => Ok(await _menuService.UpdateCustomizationGroupAsync(id, request, ct));

    [HttpDelete("customizations/{id:guid}")]
    public async Task<IActionResult> DeleteCustomizationGroup(Guid id, CancellationToken ct)
    {
        await _menuService.DeleteCustomizationGroupAsync(id, ct);
        return NoContent();
    }
}
