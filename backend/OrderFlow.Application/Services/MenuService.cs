using Microsoft.EntityFrameworkCore;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Interfaces;
using OrderFlow.Domain.Entities;
using OrderFlow.Domain.Exceptions;

namespace OrderFlow.Application.Services;

public class MenuService
{
    private readonly IOrderFlowDbContext _db;

    public MenuService(IOrderFlowDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<TableDto>> GetTablesAsync(CancellationToken ct = default)
    {
        return await _db.DiningTables
            .AsNoTracking()
            .Where(t => t.IsActive)
            .OrderBy(t => t.Number)
            .Select(t => new TableDto(t.Id, t.Number, t.Name, t.Area, t.IsActive))
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<TableDto>> GetAllTablesAsync(CancellationToken ct = default)
    {
        return await _db.DiningTables
            .AsNoTracking()
            .OrderBy(t => t.Number)
            .Select(t => new TableDto(t.Id, t.Number, t.Name, t.Area, t.IsActive))
            .ToListAsync(ct);
    }

    public async Task<TableDto> CreateTableAsync(UpsertTableRequest request, CancellationToken ct = default)
    {
        await ValidateTableRequestAsync(request, existingId: null, ct);

        var nextId = (await _db.DiningTables.MaxAsync(t => (int?)t.Id, ct) ?? 0) + 1;
        var table = new DiningTable
        {
            Id = nextId,
            Number = request.Number,
            Name = string.IsNullOrWhiteSpace(request.Name)
                ? $"Mesa {request.Number:00}"
                : request.Name.Trim(),
            Area = request.Area,
            IsActive = request.IsActive
        };

        _db.DiningTables.Add(table);
        await _db.SaveChangesAsync(ct);

        return new TableDto(table.Id, table.Number, table.Name, table.Area, table.IsActive);
    }

    public async Task<TableDto> UpdateTableAsync(int id, UpsertTableRequest request, CancellationToken ct = default)
    {
        await ValidateTableRequestAsync(request, existingId: id, ct);

        var table = await _db.DiningTables.FirstOrDefaultAsync(t => t.Id == id, ct)
            ?? throw new DomainException("Mesa não encontrada.", 404);

        table.Number = request.Number;
        table.Name = string.IsNullOrWhiteSpace(request.Name)
            ? $"Mesa {request.Number:00}"
            : request.Name.Trim();
        table.Area = request.Area;
        table.IsActive = request.IsActive;

        await _db.SaveChangesAsync(ct);

        return new TableDto(table.Id, table.Number, table.Name, table.Area, table.IsActive);
    }

    public async Task<TableDto> ToggleTableActiveAsync(int id, CancellationToken ct = default)
    {
        var table = await _db.DiningTables.FirstOrDefaultAsync(t => t.Id == id, ct)
            ?? throw new DomainException("Mesa não encontrada.", 404);

        table.IsActive = !table.IsActive;
        await _db.SaveChangesAsync(ct);

        return new TableDto(table.Id, table.Number, table.Name, table.Area, table.IsActive);
    }

    public async Task DeleteTableAsync(int id, CancellationToken ct = default)
    {
        var table = await _db.DiningTables.FirstOrDefaultAsync(t => t.Id == id, ct)
            ?? throw new DomainException("Mesa não encontrada.", 404);

        var hasOrders = await _db.Orders.AnyAsync(o => o.DiningTableId == id, ct);
        if (hasOrders)
        {
            throw new DomainException(
                "Não é possível excluir esta mesa porque já existem pedidos vinculados a ela. Você pode desativá-la.",
                409);
        }

        _db.DiningTables.Remove(table);
        await _db.SaveChangesAsync(ct);
    }

    private async Task ValidateTableRequestAsync(UpsertTableRequest request, int? existingId, CancellationToken ct)
    {
        if (request.Number <= 0)
        {
            throw new DomainException("O número da mesa deve ser maior que zero.", 400);
        }

        var duplicateNumber = await _db.DiningTables
            .AnyAsync(t => t.Number == request.Number && (!existingId.HasValue || t.Id != existingId.Value), ct);
        if (duplicateNumber)
        {
            throw new DomainException($"Já existe uma mesa cadastrada com o número {request.Number}.", 409);
        }
    }

    public async Task<MenuResponseDto> GetPublicMenuAsync(CancellationToken ct = default)
    {
        var categories = await _db.Categories
            .AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Name)
            .Select(c => new CategoryDto(c.Id, c.Name, c.Description, c.DisplayOrder, c.IsActive))
            .ToListAsync(ct);

        var activeCategoryIds = categories.Select(c => c.Id).ToHashSet();

        var products = await _db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.ProductCustomizationGroups)
                .ThenInclude(pcg => pcg.CustomizationGroup)
                    .ThenInclude(g => g.Options)
            .Where(p => p.IsAvailable && activeCategoryIds.Contains(p.CategoryId))
            .OrderBy(p => p.DisplayOrder)
            .ThenBy(p => p.Name)
            .ToListAsync(ct);

        var productDtos = products.Select(p => OrderMapper.ToDto(p, publicOnly: true)).ToList();
        return new MenuResponseDto(categories, productDtos);
    }

    public async Task<IReadOnlyList<CategoryDto>> GetAllCategoriesAsync(CancellationToken ct = default)
    {
        return await _db.Categories
            .AsNoTracking()
            .OrderBy(c => c.DisplayOrder)
            .ThenBy(c => c.Name)
            .Select(c => new CategoryDto(c.Id, c.Name, c.Description, c.DisplayOrder, c.IsActive))
            .ToListAsync(ct);
    }

    public async Task<CategoryDto> CreateCategoryAsync(UpsertCategoryRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            throw new DomainException("O nome da categoria é obrigatório.", 400);
        }

        var category = new Category
        {
            Name = request.Name.Trim(),
            Description = request.Description?.Trim(),
            DisplayOrder = request.DisplayOrder,
            IsActive = request.IsActive
        };

        _db.Categories.Add(category);
        await _db.SaveChangesAsync(ct);

        return new CategoryDto(category.Id, category.Name, category.Description, category.DisplayOrder, category.IsActive);
    }

    public async Task<CategoryDto> UpdateCategoryAsync(Guid id, UpsertCategoryRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            throw new DomainException("O nome da categoria é obrigatório.", 400);
        }

        var category = await _db.Categories.FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new DomainException("Categoria não encontrada.", 404);

        category.Name = request.Name.Trim();
        category.Description = request.Description?.Trim();
        category.DisplayOrder = request.DisplayOrder;
        category.IsActive = request.IsActive;

        await _db.SaveChangesAsync(ct);

        return new CategoryDto(category.Id, category.Name, category.Description, category.DisplayOrder, category.IsActive);
    }

    public async Task DeleteCategoryAsync(Guid id, CancellationToken ct = default)
    {
        var category = await _db.Categories.FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new DomainException("Categoria não encontrada.", 404);

        var hasProducts = await _db.Products.AnyAsync(p => p.CategoryId == id, ct);
        if (hasProducts)
        {
            throw new DomainException(
                "Não é possível excluir esta categoria porque existem produtos vinculados a ela.",
                409);
        }

        _db.Categories.Remove(category);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<ProductDto>> GetAllProductsAsync(CancellationToken ct = default)
    {
        var products = await _db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.ProductCustomizationGroups)
                .ThenInclude(pcg => pcg.CustomizationGroup)
                    .ThenInclude(g => g.Options)
            .OrderBy(p => p.DisplayOrder)
            .ThenBy(p => p.Name)
            .ToListAsync(ct);

        return products.Select(p => OrderMapper.ToDto(p)).ToList();
    }

    public async Task<ProductDto> CreateProductAsync(UpsertProductRequest request, CancellationToken ct = default)
    {
        await ValidateProductRequestAsync(request, ct);

        var product = new Product
        {
            CategoryId = request.CategoryId,
            Name = request.Name.Trim(),
            Description = request.Description?.Trim(),
            Price = request.Price,
            CostPrice = request.CostPrice,
            ImageUrl = string.IsNullOrWhiteSpace(request.ImageUrl) ? null : request.ImageUrl.Trim(),
            IsAvailable = request.IsAvailable,
            DisplayOrder = request.DisplayOrder
        };

        var order = 1;
        foreach (var groupId in request.CustomizationGroupIds.Distinct())
        {
            product.ProductCustomizationGroups.Add(new ProductCustomizationGroup
            {
                ProductId = product.Id,
                CustomizationGroupId = groupId,
                DisplayOrder = order++
            });
        }

        _db.Products.Add(product);
        await _db.SaveChangesAsync(ct);

        return await LoadProductDtoAsync(product.Id, ct);
    }

    public async Task<ProductDto> UpdateProductAsync(Guid id, UpsertProductRequest request, CancellationToken ct = default)
    {
        await ValidateProductRequestAsync(request, ct);

        var product = await _db.Products
            .Include(p => p.ProductCustomizationGroups)
            .FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new DomainException("Produto não encontrado.", 404);

        product.CategoryId = request.CategoryId;
        product.Name = request.Name.Trim();
        product.Description = request.Description?.Trim();
        product.Price = request.Price;
        product.CostPrice = request.CostPrice;
        product.ImageUrl = string.IsNullOrWhiteSpace(request.ImageUrl) ? null : request.ImageUrl.Trim();
        product.IsAvailable = request.IsAvailable;
        product.DisplayOrder = request.DisplayOrder;

        _db.ProductCustomizationGroups.RemoveRange(product.ProductCustomizationGroups);
        product.ProductCustomizationGroups.Clear();

        var order = 1;
        foreach (var groupId in request.CustomizationGroupIds.Distinct())
        {
            product.ProductCustomizationGroups.Add(new ProductCustomizationGroup
            {
                ProductId = product.Id,
                CustomizationGroupId = groupId,
                DisplayOrder = order++
            });
        }

        await _db.SaveChangesAsync(ct);

        return await LoadProductDtoAsync(product.Id, ct);
    }

    public async Task<ProductDto> ToggleProductAvailabilityAsync(Guid id, CancellationToken ct = default)
    {
        var product = await _db.Products.FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new DomainException("Produto não encontrado.", 404);

        product.IsAvailable = !product.IsAvailable;
        await _db.SaveChangesAsync(ct);

        return await LoadProductDtoAsync(product.Id, ct);
    }

    public async Task DeleteProductAsync(Guid id, CancellationToken ct = default)
    {
        var product = await _db.Products.FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new DomainException("Produto não encontrado.", 404);

        _db.Products.Remove(product);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<CustomizationGroupDto>> GetAllCustomizationGroupsAsync(CancellationToken ct = default)
    {
        var groups = await _db.CustomizationGroups
            .AsNoTracking()
            .Include(g => g.Options)
            .OrderBy(g => g.DisplayOrder)
            .ThenBy(g => g.Name)
            .ToListAsync(ct);

        return groups.Select(g => OrderMapper.ToDto(g)).ToList();
    }

    public async Task<CustomizationGroupDto> CreateCustomizationGroupAsync(
        UpsertCustomizationGroupRequest request,
        CancellationToken ct = default)
    {
        ValidateCustomizationGroupRequest(request);

        var group = new CustomizationGroup
        {
            Name = request.Name.Trim(),
            Description = request.Description?.Trim(),
            IsRequired = request.IsRequired,
            MinSelections = request.MinSelections,
            MaxSelections = request.MaxSelections,
            DisplayOrder = request.DisplayOrder,
            IsActive = request.IsActive
        };

        foreach (var opt in request.Options)
        {
            group.Options.Add(new CustomizationOption
            {
                CustomizationGroupId = group.Id,
                Name = opt.Name.Trim(),
                PriceDelta = opt.PriceDelta,
                IsAvailable = opt.IsAvailable,
                DisplayOrder = opt.DisplayOrder
            });
        }

        _db.CustomizationGroups.Add(group);
        await _db.SaveChangesAsync(ct);

        return OrderMapper.ToDto(group);
    }

    public async Task<CustomizationGroupDto> UpdateCustomizationGroupAsync(
        Guid id,
        UpsertCustomizationGroupRequest request,
        CancellationToken ct = default)
    {
        ValidateCustomizationGroupRequest(request);

        var group = await _db.CustomizationGroups
            .Include(g => g.Options)
            .FirstOrDefaultAsync(g => g.Id == id, ct)
            ?? throw new DomainException("Grupo de personalização não encontrado.", 404);

        group.Name = request.Name.Trim();
        group.Description = request.Description?.Trim();
        group.IsRequired = request.IsRequired;
        group.MinSelections = request.MinSelections;
        group.MaxSelections = request.MaxSelections;
        group.DisplayOrder = request.DisplayOrder;
        group.IsActive = request.IsActive;

        var incomingIds = request.Options
            .Where(o => o.Id.HasValue)
            .Select(o => o.Id!.Value)
            .ToHashSet();

        var toRemove = group.Options.Where(o => !incomingIds.Contains(o.Id)).ToList();
        _db.CustomizationOptions.RemoveRange(toRemove);

        foreach (var optReq in request.Options)
        {
            if (optReq.Id.HasValue)
            {
                var existing = group.Options.FirstOrDefault(o => o.Id == optReq.Id.Value);
                if (existing is not null)
                {
                    existing.Name = optReq.Name.Trim();
                    existing.PriceDelta = optReq.PriceDelta;
                    existing.IsAvailable = optReq.IsAvailable;
                    existing.DisplayOrder = optReq.DisplayOrder;
                    continue;
                }
            }

            var newOption = new CustomizationOption
            {
                CustomizationGroupId = group.Id,
                Name = optReq.Name.Trim(),
                PriceDelta = optReq.PriceDelta,
                IsAvailable = optReq.IsAvailable,
                DisplayOrder = optReq.DisplayOrder
            };
            _db.CustomizationOptions.Add(newOption);
            group.Options.Add(newOption);
        }

        await _db.SaveChangesAsync(ct);

        var updated = await _db.CustomizationGroups
            .AsNoTracking()
            .Include(g => g.Options)
            .FirstAsync(g => g.Id == id, ct);

        return OrderMapper.ToDto(updated);
    }

    public async Task DeleteCustomizationGroupAsync(Guid id, CancellationToken ct = default)
    {
        var group = await _db.CustomizationGroups
            .Include(g => g.Options)
            .Include(g => g.ProductCustomizationGroups)
            .FirstOrDefaultAsync(g => g.Id == id, ct)
            ?? throw new DomainException("Grupo de personalização não encontrado.", 404);

        _db.ProductCustomizationGroups.RemoveRange(group.ProductCustomizationGroups);
        _db.CustomizationOptions.RemoveRange(group.Options);
        _db.CustomizationGroups.Remove(group);
        await _db.SaveChangesAsync(ct);
    }

    private async Task ValidateProductRequestAsync(UpsertProductRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            throw new DomainException("O nome do produto é obrigatório.", 400);
        }

        if (request.Price < 0)
        {
            throw new DomainException("O preço do produto não pode ser negativo.", 400);
        }

        if (request.CostPrice < 0)
        {
            throw new DomainException("O custo do produto não pode ser negativo.", 400);
        }

        var categoryExists = await _db.Categories.AnyAsync(c => c.Id == request.CategoryId, ct);
        if (!categoryExists)
        {
            throw new DomainException("Categoria selecionada não existe.", 400);
        }

        var distinctGroupIds = request.CustomizationGroupIds.Distinct().ToList();
        if (distinctGroupIds.Count > 0)
        {
            var foundCount = await _db.CustomizationGroups
                .CountAsync(g => distinctGroupIds.Contains(g.Id), ct);

            if (foundCount != distinctGroupIds.Count)
            {
                throw new DomainException("Um ou mais grupos de personalização não existem.", 400);
            }
        }
    }

    private static void ValidateCustomizationGroupRequest(UpsertCustomizationGroupRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            throw new DomainException("O nome do grupo de personalização é obrigatório.", 400);
        }

        if (request.MinSelections < 0 || request.MaxSelections < 0)
        {
            throw new DomainException("Os limites de seleção não podem ser negativos.", 400);
        }

        if (request.MaxSelections > 0 && request.MinSelections > request.MaxSelections)
        {
            throw new DomainException("O mínimo de seleções não pode ser maior que o máximo.", 400);
        }

        if (request.Options.Any(o => string.IsNullOrWhiteSpace(o.Name)))
        {
            throw new DomainException("Todas as opções de personalização devem ter um nome.", 400);
        }
    }

    private async Task<ProductDto> LoadProductDtoAsync(Guid id, CancellationToken ct)
    {
        var product = await _db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.ProductCustomizationGroups)
                .ThenInclude(pcg => pcg.CustomizationGroup)
                    .ThenInclude(g => g.Options)
            .FirstAsync(p => p.Id == id, ct);

        return OrderMapper.ToDto(product);
    }
}
