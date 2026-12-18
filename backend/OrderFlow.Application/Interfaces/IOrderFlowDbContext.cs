using Microsoft.EntityFrameworkCore;
using OrderFlow.Domain.Entities;

namespace OrderFlow.Application.Interfaces;

public interface IOrderFlowDbContext
{
    DbSet<DiningTable> DiningTables { get; }
    DbSet<Category> Categories { get; }
    DbSet<Product> Products { get; }
    DbSet<CustomizationGroup> CustomizationGroups { get; }
    DbSet<CustomizationOption> CustomizationOptions { get; }
    DbSet<ProductCustomizationGroup> ProductCustomizationGroups { get; }
    DbSet<Order> Orders { get; }
    DbSet<OrderItem> OrderItems { get; }
    DbSet<OrderItemCustomization> OrderItemCustomizations { get; }
    DbSet<Expense> Expenses { get; }
    DbSet<StoreSettings> StoreSettings { get; }

    Task<bool> CanConnectAsync(CancellationToken cancellationToken = default);
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
