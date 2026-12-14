using OrderFlow.Application.DTOs;
using OrderFlow.Domain.Entities;

namespace OrderFlow.Application.Services;

internal static class OrderMapper
{
    public static OrderDto ToDto(Order order)
    {
        var items = order.Items
            .Select(i => new OrderItemDto(
                i.Id,
                i.ProductId,
                i.ProductNameSnapshot,
                i.UnitPriceSnapshot,
                i.UnitCostSnapshot,
                i.Quantity,
                i.Notes,
                i.TotalPrice,
                i.TotalCost,
                i.Customizations
                    .Select(c => new OrderItemCustomizationDto(
                        c.Id,
                        c.CustomizationOptionId,
                        c.GroupNameSnapshot,
                        c.OptionNameSnapshot,
                        c.PriceDeltaSnapshot))
                    .ToList()))
            .ToList();

        return new OrderDto(
            order.Id,
            order.OrderNumber,
            order.DiningTableId,
            order.TableNumberSnapshot,
            order.TableNameSnapshot,
            order.TableAreaSnapshot,
            order.CustomerName,
            order.Notes,
            order.Status,
            order.PaymentStatus,
            order.PaymentMethod,
            order.ConsumptionType,
            order.TotalAmount,
            order.CancellationReason,
            order.CreatedAt,
            order.UpdatedAt,
            order.ReadyAt,
            order.FinalizedAt,
            order.CanceledAt,
            order.PaidAt,
            items);
    }

    public static CustomizationGroupDto ToDto(CustomizationGroup group, bool onlyAvailableOptions = false)
    {
        var options = group.Options
            .Where(o => !onlyAvailableOptions || o.IsAvailable)
            .OrderBy(o => o.DisplayOrder)
            .ThenBy(o => o.Name)
            .Select(o => new CustomizationOptionDto(
                o.Id,
                o.Name,
                o.PriceDelta,
                o.IsAvailable,
                o.DisplayOrder))
            .ToList();

        return new CustomizationGroupDto(
            group.Id,
            group.Name,
            group.Description,
            group.IsRequired,
            group.MinSelections,
            group.MaxSelections,
            group.DisplayOrder,
            group.IsActive,
            options);
    }

    public static ProductDto ToDto(Product product, bool publicOnly = false)
    {
        var groups = product.ProductCustomizationGroups
            .Where(pcg => !publicOnly || pcg.CustomizationGroup.IsActive)
            .OrderBy(pcg => pcg.DisplayOrder)
            .ThenBy(pcg => pcg.CustomizationGroup.DisplayOrder)
            .Select(pcg => ToDto(pcg.CustomizationGroup, publicOnly))
            .Where(g => !publicOnly || g.Options.Count > 0)
            .ToList();

        return new ProductDto(
            product.Id,
            product.CategoryId,
            product.Category?.Name ?? string.Empty,
            product.Name,
            product.Description,
            product.Price,
            publicOnly ? 0m : product.CostPrice,
            product.ImageUrl,
            product.IsAvailable,
            product.DisplayOrder,
            groups);
    }

    public static ExpenseDto ToDto(Expense expense)
    {
        return new ExpenseDto(
            expense.Id,
            expense.Description,
            expense.Category,
            expense.Amount,
            expense.ExpenseDate,
            expense.Notes,
            expense.CreatedAt);
    }
}
