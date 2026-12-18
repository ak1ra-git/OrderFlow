using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using OrderFlow.Application.Interfaces;
using OrderFlow.Domain.Entities;

namespace OrderFlow.Infrastructure.Persistence;

public class OrderFlowDbContext : DbContext, IOrderFlowDbContext
{
    public OrderFlowDbContext(DbContextOptions<OrderFlowDbContext> options) : base(options)
    {
    }

    public DbSet<DiningTable> DiningTables => Set<DiningTable>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<CustomizationGroup> CustomizationGroups => Set<CustomizationGroup>();
    public DbSet<CustomizationOption> CustomizationOptions => Set<CustomizationOption>();
    public DbSet<ProductCustomizationGroup> ProductCustomizationGroups => Set<ProductCustomizationGroup>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<OrderItemCustomization> OrderItemCustomizations => Set<OrderItemCustomization>();
    public DbSet<Expense> Expenses => Set<Expense>();
    public DbSet<StoreSettings> StoreSettings => Set<StoreSettings>();

    public Task<bool> CanConnectAsync(CancellationToken cancellationToken = default) =>
        Database.CanConnectAsync(cancellationToken);

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<DiningTable>(entity =>
        {
            entity.ToTable("dining_tables");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Id).ValueGeneratedNever();
            entity.Property(e => e.Name).HasMaxLength(60).IsRequired();
            entity.HasIndex(e => e.Number).IsUnique();
        });

        modelBuilder.Entity<Category>(entity =>
        {
            entity.ToTable("categories");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Name).HasMaxLength(100).IsRequired();
            entity.Property(e => e.Description).HasMaxLength(300);
        });

        modelBuilder.Entity<Product>(entity =>
        {
            entity.ToTable("products");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Name).HasMaxLength(140).IsRequired();
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.Property(e => e.Price).HasPrecision(10, 2);
            entity.Property(e => e.CostPrice).HasPrecision(10, 2);
            entity.Property(e => e.ImageUrl).HasMaxLength(500);

            entity.HasOne(e => e.Category)
                .WithMany(c => c.Products)
                .HasForeignKey(e => e.CategoryId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<CustomizationGroup>(entity =>
        {
            entity.ToTable("customization_groups");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Name).HasMaxLength(100).IsRequired();
            entity.Property(e => e.Description).HasMaxLength(300);
        });

        modelBuilder.Entity<CustomizationOption>(entity =>
        {
            entity.ToTable("customization_options");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Name).HasMaxLength(100).IsRequired();
            entity.Property(e => e.PriceDelta).HasPrecision(10, 2);

            entity.HasOne(e => e.CustomizationGroup)
                .WithMany(g => g.Options)
                .HasForeignKey(e => e.CustomizationGroupId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ProductCustomizationGroup>(entity =>
        {
            entity.ToTable("product_customization_groups");
            entity.HasKey(e => new { e.ProductId, e.CustomizationGroupId });

            entity.HasOne(e => e.Product)
                .WithMany(p => p.ProductCustomizationGroups)
                .HasForeignKey(e => e.ProductId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.CustomizationGroup)
                .WithMany(g => g.ProductCustomizationGroups)
                .HasForeignKey(e => e.CustomizationGroupId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Order>(entity =>
        {
            entity.ToTable("orders");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.TableNameSnapshot).HasMaxLength(60).IsRequired();
            entity.Property(e => e.CustomerName).HasMaxLength(120).IsRequired();
            entity.Property(e => e.Notes).HasMaxLength(500);
            entity.Property(e => e.TotalAmount).HasPrecision(10, 2);
            entity.Property(e => e.CancellationReason).HasMaxLength(500);

            entity.HasIndex(e => e.OrderNumber).IsUnique();
            entity.HasIndex(e => e.CreatedAt);
            entity.HasIndex(e => new { e.Status, e.PaymentStatus });

            entity.HasOne(e => e.DiningTable)
                .WithMany(t => t.Orders)
                .HasForeignKey(e => e.DiningTableId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<OrderItem>(entity =>
        {
            entity.ToTable("order_items");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.ProductNameSnapshot).HasMaxLength(140).IsRequired();
            entity.Property(e => e.UnitPriceSnapshot).HasPrecision(10, 2);
            entity.Property(e => e.UnitCostSnapshot).HasPrecision(10, 2);
            entity.Property(e => e.Notes).HasMaxLength(300);
            entity.Property(e => e.TotalPrice).HasPrecision(10, 2);
            entity.Property(e => e.TotalCost).HasPrecision(10, 2);

            entity.HasOne(e => e.Order)
                .WithMany(o => o.Items)
                .HasForeignKey(e => e.OrderId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Expense>(entity =>
        {
            entity.ToTable("expenses");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Description).HasMaxLength(200).IsRequired();
            entity.Property(e => e.Category).HasMaxLength(80).IsRequired();
            entity.Property(e => e.Amount).HasPrecision(10, 2);
            entity.Property(e => e.Notes).HasMaxLength(400);
            entity.HasIndex(e => e.ExpenseDate);
        });

        modelBuilder.Entity<StoreSettings>(entity =>
        {
            entity.ToTable("store_settings");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Id).ValueGeneratedNever();
            entity.Property(e => e.StoreName).HasMaxLength(120).IsRequired();
            entity.Property(e => e.Subtitle).HasMaxLength(200);
            entity.Property(e => e.ThemePreset).HasMaxLength(50).IsRequired();
            entity.Property(e => e.AdminPasswordHash).HasMaxLength(300);
        });

        modelBuilder.Entity<OrderItemCustomization>(entity =>
        {
            entity.ToTable("order_item_customizations");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.GroupNameSnapshot).HasMaxLength(100).IsRequired();
            entity.Property(e => e.OptionNameSnapshot).HasMaxLength(100).IsRequired();
            entity.Property(e => e.PriceDeltaSnapshot).HasPrecision(10, 2);

            entity.HasOne(e => e.OrderItem)
                .WithMany(i => i.Customizations)
                .HasForeignKey(e => e.OrderItemId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        if (Database.IsSqlite())
        {
            var dtoConverter = new DateTimeOffsetToBinaryConverter();
            foreach (var entityType in modelBuilder.Model.GetEntityTypes())
            {
                foreach (var property in entityType.GetProperties())
                {
                    if (property.ClrType == typeof(DateTimeOffset) || property.ClrType == typeof(DateTimeOffset?))
                    {
                        property.SetValueConverter(dtoConverter);
                    }
                }
            }
        }
    }
}
