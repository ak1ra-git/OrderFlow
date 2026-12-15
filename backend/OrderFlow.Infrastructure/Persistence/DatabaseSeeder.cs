using Microsoft.EntityFrameworkCore;
using OrderFlow.Domain.Entities;
using OrderFlow.Domain.Enums;

namespace OrderFlow.Infrastructure.Persistence;

public static class DatabaseSeeder
{
    public static async Task SeedAsync(OrderFlowDbContext db, CancellationToken ct = default)
    {
        await SeedStoreSettingsAsync(db, ct);
        await SeedTablesAsync(db, ct);

        if (await db.Categories.AnyAsync(ct))
        {
            return;
        }

        var catAcai = new Category
        {
            Name = "Açaí & Tigelas",
            Description = "Açaí cremoso montado na hora do seu jeito",
            DisplayOrder = 1,
            IsActive = true
        };
        var catLanches = new Category
        {
            Name = "Lanches Artesanais",
            Description = "Hambúrgueres e sanduíches preparados na chapa",
            DisplayOrder = 2,
            IsActive = true
        };
        var catPorcoes = new Category
        {
            Name = "Porções & Salgados",
            Description = "Para compartilhar na mesa ou petiscar",
            DisplayOrder = 3,
            IsActive = true
        };
        var catBebidas = new Category
        {
            Name = "Bebidas",
            Description = "Sucos naturais, refrigerantes e águas",
            DisplayOrder = 4,
            IsActive = true
        };

        db.Categories.AddRange(catAcai, catLanches, catPorcoes, catBebidas);

        var grpGranola = new CustomizationGroup
        {
            Name = "Granola",
            Description = "Escolha como prefere a granola",
            IsRequired = false,
            MinSelections = 0,
            MaxSelections = 1,
            DisplayOrder = 1,
            IsActive = true,
            Options =
            {
                new CustomizationOption { Name = "Granola tradicional", PriceDelta = 0m, DisplayOrder = 1 },
                new CustomizationOption { Name = "Pouca granola", PriceDelta = 0m, DisplayOrder = 2 },
                new CustomizationOption { Name = "Sem granola", PriceDelta = 0m, DisplayOrder = 3 },
                new CustomizationOption { Name = "Granola extra", PriceDelta = 3.00m, DisplayOrder = 4 }
            }
        };

        var grpCalda = new CustomizationGroup
        {
            Name = "Calda",
            Description = "Escolha a cobertura do seu açaí",
            IsRequired = false,
            MinSelections = 0,
            MaxSelections = 1,
            DisplayOrder = 2,
            IsActive = true,
            Options =
            {
                new CustomizationOption { Name = "Sem calda", PriceDelta = 0m, DisplayOrder = 1 },
                new CustomizationOption { Name = "Calda de morango", PriceDelta = 0m, DisplayOrder = 2 },
                new CustomizationOption { Name = "Calda de chocolate", PriceDelta = 0m, DisplayOrder = 3 },
                new CustomizationOption { Name = "Leite condensado", PriceDelta = 2.50m, DisplayOrder = 4 }
            }
        };

        var grpAdicionaisAcai = new CustomizationGroup
        {
            Name = "Adicionais",
            Description = "Turbine seu açaí com até 4 adicionais",
            IsRequired = false,
            MinSelections = 0,
            MaxSelections = 4,
            DisplayOrder = 3,
            IsActive = true,
            Options =
            {
                new CustomizationOption { Name = "Banana em rodelas", PriceDelta = 2.00m, DisplayOrder = 1 },
                new CustomizationOption { Name = "Morango fresco", PriceDelta = 4.00m, DisplayOrder = 2 },
                new CustomizationOption { Name = "Leite em pó", PriceDelta = 3.00m, DisplayOrder = 3 },
                new CustomizationOption { Name = "Paçoca", PriceDelta = 2.50m, DisplayOrder = 4 },
                new CustomizationOption { Name = "Creme de avelã", PriceDelta = 5.50m, DisplayOrder = 5 }
            }
        };

        var grpLancheCustom = new CustomizationGroup
        {
            Name = "Personalização do Lanche",
            Description = "Ajuste os ingredientes ou adicione extras",
            IsRequired = false,
            MinSelections = 0,
            MaxSelections = 5,
            DisplayOrder = 4,
            IsActive = true,
            Options =
            {
                new CustomizationOption { Name = "Sem cebola", PriceDelta = 0m, DisplayOrder = 1 },
                new CustomizationOption { Name = "Sem tomate", PriceDelta = 0m, DisplayOrder = 2 },
                new CustomizationOption { Name = "Sem maionese", PriceDelta = 0m, DisplayOrder = 3 },
                new CustomizationOption { Name = "Bacon crocante extra", PriceDelta = 4.50m, DisplayOrder = 4 },
                new CustomizationOption { Name = "Queijo cheddar extra", PriceDelta = 3.50m, DisplayOrder = 5 }
            }
        };

        var grpBebida = new CustomizationGroup
        {
            Name = "Preparo da Bebida",
            Description = "Preferências de gelo e açúcar",
            IsRequired = false,
            MinSelections = 0,
            MaxSelections = 2,
            DisplayOrder = 5,
            IsActive = true,
            Options =
            {
                new CustomizationOption { Name = "Com gelo e limão", PriceDelta = 0m, DisplayOrder = 1 },
                new CustomizationOption { Name = "Sem gelo", PriceDelta = 0m, DisplayOrder = 2 },
                new CustomizationOption { Name = "Sem açúcar", PriceDelta = 0m, DisplayOrder = 3 }
            }
        };

        db.CustomizationGroups.AddRange(grpGranola, grpCalda, grpAdicionaisAcai, grpLancheCustom, grpBebida);

        var products = new List<Product>
        {
            CreateProduct(catAcai.Id, "Açaí Tradicional 300ml", "Açaí batido puro e cremoso servido no copo.", 16.00m, 6.50m, "/images/products/acai.svg", 1, grpGranola, grpCalda, grpAdicionaisAcai),
            CreateProduct(catAcai.Id, "Açaí Turbo 500ml", "Porção generosa de açaí para matar a fome.", 23.00m, 9.20m, "/images/products/acai.svg", 2, grpGranola, grpCalda, grpAdicionaisAcai),
            CreateProduct(catAcai.Id, "Tigela Bowl da Casa 700ml", "Nossa maior tigela de açaí para montar como quiser.", 31.00m, 12.50m, "/images/products/acai.svg", 3, grpGranola, grpCalda, grpAdicionaisAcai),
            CreateProduct(catLanches.Id, "X-Salada Artesanal", "Pão brioche, hambúrguer 150g, queijo prato, alface, tomate e maionese verde.", 24.90m, 10.50m, "/images/products/burger.svg", 1, grpLancheCustom),
            CreateProduct(catLanches.Id, "X-Bacon Cheddar", "Pão brioche, hambúrguer 150g, cheddar cremoso, bacon crocante e cebola caramelizada.", 29.90m, 12.80m, "/images/products/burger.svg", 2, grpLancheCustom),
            CreateProduct(catLanches.Id, "Misto Quente na Chapa", "Pão de forma artesanal tostado na manteiga com presunto e queijo derretido.", 14.50m, 5.80m, "/images/products/sandwich.svg", 3, grpLancheCustom),
            CreateProduct(catPorcoes.Id, "Batata Frita Crocante", "Porção individual ou para dividir (350g) sequinha e crocante.", 19.00m, 6.20m, "/images/products/fries.svg", 1),
            CreateProduct(catPorcoes.Id, "Coxinha de Frango com Catupiry", "Massa leve e crocante recheada com frango desfiado e requeijão.", 9.50m, 3.40m, "/images/products/snack.svg", 2),
            CreateProduct(catBebidas.Id, "Suco Natural de Laranja 400ml", "Espremido na hora, 100% fruta.", 10.00m, 3.50m, "/images/products/juice.svg", 1, grpBebida),
            CreateProduct(catBebidas.Id, "Refrigerante Lata 350ml", "Coca-Cola, Guaraná Antarctica ou Sprite bem gelado.", 7.00m, 3.10m, "/images/products/soda.svg", 2, grpBebida),
            CreateProduct(catBebidas.Id, "Água Mineral Sem Gás 500ml", "Garrafa 500ml gelada.", 4.50m, 1.20m, "/images/products/water.svg", 3)
        };

        db.Products.AddRange(products);
        await db.SaveChangesAsync(ct);
    }

    private static async Task SeedStoreSettingsAsync(OrderFlowDbContext db, CancellationToken ct)
    {
        if (await db.StoreSettings.AnyAsync(ct))
        {
            return;
        }

        var defaultName = Environment.GetEnvironmentVariable("DEFAULT_STORE_NAME");
        db.StoreSettings.Add(new StoreSettings
        {
            Id = 1,
            StoreName = string.IsNullOrWhiteSpace(defaultName) ? "Mister M Gourmet" : defaultName.Trim(),
            Subtitle = "Morango do Amor • Açaí & Burguer Artesanal",
            IsAcceptingOrders = true,
            UpdatedAt = DateTimeOffset.UtcNow
        });

        await db.SaveChangesAsync(ct);
    }

    private static async Task SeedTablesAsync(OrderFlowDbContext db, CancellationToken ct)
    {
        if (await db.DiningTables.AnyAsync(ct))
        {
            return;
        }

        var tables = new[]
        {
            new DiningTable { Id = 1, Number = 1, Name = "Mesa 01", Area = TableArea.Interna, IsActive = true },
            new DiningTable { Id = 2, Number = 2, Name = "Mesa 02", Area = TableArea.Interna, IsActive = true },
            new DiningTable { Id = 3, Number = 3, Name = "Mesa 03", Area = TableArea.Interna, IsActive = true },
            new DiningTable { Id = 4, Number = 4, Name = "Mesa 04", Area = TableArea.Interna, IsActive = true },
            new DiningTable { Id = 5, Number = 5, Name = "Mesa 05", Area = TableArea.Externa, IsActive = true },
            new DiningTable { Id = 6, Number = 6, Name = "Mesa 06", Area = TableArea.Externa, IsActive = true }
        };

        db.DiningTables.AddRange(tables);
        await db.SaveChangesAsync(ct);
    }

    private static Product CreateProduct(
        Guid categoryId,
        string name,
        string description,
        decimal price,
        decimal costPrice,
        string imageUrl,
        int displayOrder,
        params CustomizationGroup[] groups)
    {
        var product = new Product
        {
            CategoryId = categoryId,
            Name = name,
            Description = description,
            Price = price,
            CostPrice = costPrice,
            ImageUrl = imageUrl,
            IsAvailable = true,
            DisplayOrder = displayOrder
        };

        var order = 1;
        foreach (var group in groups)
        {
            product.ProductCustomizationGroups.Add(new ProductCustomizationGroup
            {
                ProductId = product.Id,
                CustomizationGroupId = group.Id,
                DisplayOrder = order++
            });
        }

        return product;
    }
}
