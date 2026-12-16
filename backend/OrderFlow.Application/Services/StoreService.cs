using Microsoft.EntityFrameworkCore;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Interfaces;
using OrderFlow.Domain.Entities;
using OrderFlow.Domain.Exceptions;

namespace OrderFlow.Application.Services;

public class StoreService
{
    public const string DefaultThemePreset = "creme-gourmet";
    private static readonly HashSet<string> AllowedThemes = new(StringComparer.OrdinalIgnoreCase)
    {
        "creme-gourmet",
        "amarelo-solar",
        "preto-dourado",
        "acai-roxo",
        "morango-vermelho"
    };

    private readonly IOrderFlowDbContext _db;

    public StoreService(IOrderFlowDbContext db)
    {
        _db = db;
    }

    public async Task<StoreSettingsDto> GetSettingsAsync(CancellationToken ct = default)
    {
        var settings = await _db.StoreSettings
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == 1, ct);

        if (settings is null)
        {
            return new StoreSettingsDto(
                "Mister M Gourmet",
                "Morango do Amor • Açaí & Burguer Artesanal",
                true,
                DefaultThemePreset,
                DateTimeOffset.UtcNow);
        }

        return new StoreSettingsDto(
            settings.StoreName,
            settings.Subtitle,
            settings.IsAcceptingOrders,
            NormalizeTheme(settings.ThemePreset),
            settings.UpdatedAt);
    }

    public async Task<StoreSettingsDto> UpdateSettingsAsync(
        UpdateStoreSettingsRequest request,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.StoreName))
        {
            throw new DomainException("O nome do estabelecimento é obrigatório.", 400);
        }

        var now = DateTimeOffset.UtcNow;
        var settings = await _db.StoreSettings.FirstOrDefaultAsync(s => s.Id == 1, ct);
        var nextTheme = request.ThemePreset is not null
            ? NormalizeTheme(request.ThemePreset)
            : NormalizeTheme(settings?.ThemePreset);

        if (settings is null)
        {
            settings = new StoreSettings
            {
                Id = 1,
                StoreName = request.StoreName.Trim(),
                Subtitle = string.IsNullOrWhiteSpace(request.Subtitle) ? null : request.Subtitle.Trim(),
                IsAcceptingOrders = request.IsAcceptingOrders,
                ThemePreset = nextTheme,
                UpdatedAt = now
            };
            _db.StoreSettings.Add(settings);
        }
        else
        {
            settings.StoreName = request.StoreName.Trim();
            settings.Subtitle = string.IsNullOrWhiteSpace(request.Subtitle) ? null : request.Subtitle.Trim();
            settings.IsAcceptingOrders = request.IsAcceptingOrders;
            settings.ThemePreset = nextTheme;
            settings.UpdatedAt = now;
        }

        await _db.SaveChangesAsync(ct);

        return new StoreSettingsDto(
            settings.StoreName,
            settings.Subtitle,
            settings.IsAcceptingOrders,
            settings.ThemePreset,
            settings.UpdatedAt);
    }

    private static string NormalizeTheme(string? themePreset)
    {
        if (!string.IsNullOrWhiteSpace(themePreset) && AllowedThemes.Contains(themePreset.Trim()))
        {
            return themePreset.Trim().ToLowerInvariant();
        }
        return DefaultThemePreset;
    }

    public async Task<OrderFlowBackupDto> ExportBackupAsync(CancellationToken ct = default)
    {
        var settings = await GetSettingsAsync(ct);

        var tables = await _db.DiningTables
            .AsNoTracking()
            .OrderBy(t => t.Number)
            .Select(t => new TableDto(t.Id, t.Number, t.Name, t.Area, t.IsActive))
            .ToListAsync(ct);

        var categories = await _db.Categories
            .AsNoTracking()
            .OrderBy(c => c.DisplayOrder)
            .Select(c => new CategoryDto(c.Id, c.Name, c.Description, c.DisplayOrder, c.IsActive))
            .ToListAsync(ct);

        var groups = await _db.CustomizationGroups
            .AsNoTracking()
            .Include(g => g.Options)
            .OrderBy(g => g.DisplayOrder)
            .ToListAsync(ct);

        var products = await _db.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .Include(p => p.ProductCustomizationGroups)
                .ThenInclude(pcg => pcg.CustomizationGroup)
                    .ThenInclude(g => g.Options)
            .OrderBy(p => p.DisplayOrder)
            .ToListAsync(ct);

        var orders = await _db.Orders
            .AsNoTracking()
            .Include(o => o.Items)
                .ThenInclude(i => i.Customizations)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync(ct);

        var expenses = await _db.Expenses
            .AsNoTracking()
            .OrderByDescending(e => e.ExpenseDate)
            .ToListAsync(ct);

        return new OrderFlowBackupDto(
            DateTimeOffset.UtcNow,
            settings,
            tables,
            categories,
            groups.Select(g => OrderMapper.ToDto(g)).ToList(),
            products.Select(p => OrderMapper.ToDto(p)).ToList(),
            orders.Select(OrderMapper.ToDto).ToList(),
            expenses.Select(OrderMapper.ToDto).ToList());
    }
}
