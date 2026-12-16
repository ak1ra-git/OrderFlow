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

        var hasCategories = await db.Categories.AnyAsync(ct);
        if (hasCategories)
        {
            var hasOldDemoProducts =
                !await db.Categories.AnyAsync(c => c.Name == "Taças Especiais", ct) &&
                await db.Products.AnyAsync(
                    p => p.Name == "Batata Frita Crocante" || p.Name == "Tigela Bowl da Casa 700ml",
                    ct);

            if (!hasOldDemoProducts)
            {
                await EnsureCaldasGroupAsync(db, ct);
                return;
            }

            // Substitui apenas o cardápio genérico inicial pelo cardápio oficial da Mister M,
            // preservando pedidos históricos, mesas, despesas e configurações da loja.
            db.ProductCustomizationGroups.RemoveRange(await db.ProductCustomizationGroups.ToListAsync(ct));
            db.Products.RemoveRange(await db.Products.ToListAsync(ct));
            db.CustomizationOptions.RemoveRange(await db.CustomizationOptions.ToListAsync(ct));
            db.CustomizationGroups.RemoveRange(await db.CustomizationGroups.ToListAsync(ct));
            db.Categories.RemoveRange(await db.Categories.ToListAsync(ct));
            await db.SaveChangesAsync(ct);
        }

        var catTacas = new Category
        {
            Name = "Taças Especiais",
            Description = "Tudo feito na hora! Morango do Amor, Creme de Amora e Açaí Batido",
            DisplayOrder = 1,
            IsActive = true
        };
        var catViagem = new Category
        {
            Name = "Copos e Potes Para Viagem",
            Description = "Monte seu copo ou pote para levar com você",
            DisplayOrder = 2,
            IsActive = true
        };
        var catBurguer = new Category
        {
            Name = "Mister Burguer",
            Description = "Pão de brioche artesanal, smash 200g e 01 Guaravita grátis!",
            DisplayOrder = 3,
            IsActive = true
        };
        var catQuentes = new Category
        {
            Name = "Bebidas Quentes",
            Description = "Cafés, cappuccinos e chocolates quentes",
            DisplayOrder = 4,
            IsActive = true
        };
        var catGeladas = new Category
        {
            Name = "Bebidas",
            Description = "Refrigerantes, sucos, chás e águas bem gelados",
            DisplayOrder = 5,
            IsActive = true
        };

        db.Categories.AddRange(catTacas, catViagem, catBurguer, catQuentes, catGeladas);

        var grpTamanhoTaca = new CustomizationGroup
        {
            Name = "Tamanho da Taça",
            Description = "Escolha o tamanho (250ml, 350ml ou 500ml)",
            IsRequired = true,
            MinSelections = 1,
            MaxSelections = 1,
            DisplayOrder = 1,
            IsActive = true,
            Options =
            {
                new CustomizationOption { Name = "250ml", PriceDelta = 0m, DisplayOrder = 1 },
                new CustomizationOption { Name = "350ml", PriceDelta = 3.00m, DisplayOrder = 2 },
                new CustomizationOption { Name = "500ml", PriceDelta = 13.00m, DisplayOrder = 3 }
            }
        };

        var grpTamanhoAcai = new CustomizationGroup
        {
            Name = "Tamanho do Açaí",
            Description = "Escolha o tamanho (250ml, 350ml ou 500ml)",
            IsRequired = true,
            MinSelections = 1,
            MaxSelections = 1,
            DisplayOrder = 2,
            IsActive = true,
            Options =
            {
                new CustomizationOption { Name = "250ml", PriceDelta = 0m, DisplayOrder = 1 },
                new CustomizationOption { Name = "350ml", PriceDelta = 5.00m, DisplayOrder = 2 },
                new CustomizationOption { Name = "500ml", PriceDelta = 15.00m, DisplayOrder = 3 }
            }
        };

        var grpSaborViagem = new CustomizationGroup
        {
            Name = "Sabor Principal",
            Description = "Escolha a base do seu copo ou pote",
            IsRequired = true,
            MinSelections = 1,
            MaxSelections = 1,
            DisplayOrder = 3,
            IsActive = true,
            Options =
            {
                new CustomizationOption { Name = "Açaí Batido", PriceDelta = 0m, DisplayOrder = 1 },
                new CustomizationOption { Name = "Creme de Amora", PriceDelta = 0m, DisplayOrder = 2 },
                new CustomizationOption { Name = "Morango do Amor", PriceDelta = 0m, DisplayOrder = 3 }
            }
        };

        var grpConfeitos = new CustomizationGroup
        {
            Name = "Confeitos Açaí",
            Description = "Monte com seus confeitos favoritos",
            IsRequired = false,
            MinSelections = 0,
            MaxSelections = 12,
            DisplayOrder = 4,
            IsActive = true,
            Options =
            {
                new CustomizationOption { Name = "Granola", PriceDelta = 0m, DisplayOrder = 1 },
                new CustomizationOption { Name = "Paçoca", PriceDelta = 0m, DisplayOrder = 2 },
                new CustomizationOption { Name = "Amendoim Picado", PriceDelta = 0m, DisplayOrder = 3 },
                new CustomizationOption { Name = "Leite Ninho", PriceDelta = 0m, DisplayOrder = 4 },
                new CustomizationOption { Name = "Amendoim Meia banda", PriceDelta = 0m, DisplayOrder = 5 },
                new CustomizationOption { Name = "Sucrilhos Moça Flakes", PriceDelta = 0m, DisplayOrder = 6 },
                new CustomizationOption { Name = "Chocoball", PriceDelta = 0m, DisplayOrder = 7 },
                new CustomizationOption { Name = "Granulados", PriceDelta = 0m, DisplayOrder = 8 },
                new CustomizationOption { Name = "Cookie Branco", PriceDelta = 0m, DisplayOrder = 9 },
                new CustomizationOption { Name = "Cookie Preto", PriceDelta = 0m, DisplayOrder = 10 },
                new CustomizationOption { Name = "Marshmallow", PriceDelta = 0m, DisplayOrder = 11 },
                new CustomizationOption { Name = "Confete", PriceDelta = 0m, DisplayOrder = 12 }
            }
        };

        var grpCaldas = CreateCaldasGroup();

        var grpAdicionaisExtras = new CustomizationGroup
        {
            Name = "Adicionais Extras",
            Description = "Monte do seu jeito",
            IsRequired = false,
            MinSelections = 0,
            MaxSelections = 10,
            DisplayOrder = 6,
            IsActive = true,
            Options =
            {
                new CustomizationOption { Name = "Nutella", PriceDelta = 5.00m, DisplayOrder = 1 },
                new CustomizationOption { Name = "Chantilly", PriceDelta = 5.00m, DisplayOrder = 2 },
                new CustomizationOption { Name = "Frutas (Morango ou Banana)", PriceDelta = 5.00m, DisplayOrder = 3 },
                new CustomizationOption { Name = "Ovomaltine", PriceDelta = 5.00m, DisplayOrder = 4 },
                new CustomizationOption { Name = "Kinder Bueno", PriceDelta = 10.00m, DisplayOrder = 5 },
                new CustomizationOption { Name = "Kit Kat", PriceDelta = 10.00m, DisplayOrder = 6 },
                new CustomizationOption { Name = "Bis", PriceDelta = 10.00m, DisplayOrder = 7 },
                new CustomizationOption { Name = "Ferrero Rocher", PriceDelta = 10.00m, DisplayOrder = 8 },
                new CustomizationOption { Name = "Raffaello", PriceDelta = 10.00m, DisplayOrder = 9 },
                new CustomizationOption { Name = "Galak", PriceDelta = 10.00m, DisplayOrder = 10 }
            }
        };

        var grpMolhosBurguer = new CustomizationGroup
        {
            Name = "Acompanhamento de Molhos",
            Description = "Escolha os molhos para acompanhar seu burguer",
            IsRequired = false,
            MinSelections = 0,
            MaxSelections = 4,
            DisplayOrder = 7,
            IsActive = true,
            Options =
            {
                new CustomizationOption { Name = "Barbecue", PriceDelta = 0m, DisplayOrder = 1 },
                new CustomizationOption { Name = "Ketchup", PriceDelta = 0m, DisplayOrder = 2 },
                new CustomizationOption { Name = "Maionese", PriceDelta = 0m, DisplayOrder = 3 },
                new CustomizationOption { Name = "Mostarda", PriceDelta = 0m, DisplayOrder = 4 }
            }
        };

        var grpRetirarBurguer = new CustomizationGroup
        {
            Name = "Retirar Ingredientes",
            Description = "Seu hambúrguer, do seu jeito",
            IsRequired = false,
            MinSelections = 0,
            MaxSelections = 6,
            DisplayOrder = 8,
            IsActive = true,
            Options =
            {
                new CustomizationOption { Name = "Sem cebola roxa", PriceDelta = 0m, DisplayOrder = 1 },
                new CustomizationOption { Name = "Sem tomate", PriceDelta = 0m, DisplayOrder = 2 },
                new CustomizationOption { Name = "Sem alface", PriceDelta = 0m, DisplayOrder = 3 },
                new CustomizationOption { Name = "Sem bacon", PriceDelta = 0m, DisplayOrder = 4 },
                new CustomizationOption { Name = "Sem queijo cheddar", PriceDelta = 0m, DisplayOrder = 5 },
                new CustomizationOption { Name = "Sem molho especial", PriceDelta = 0m, DisplayOrder = 6 }
            }
        };

        db.CustomizationGroups.AddRange(
            grpTamanhoTaca,
            grpTamanhoAcai,
            grpSaborViagem,
            grpConfeitos,
            grpCaldas,
            grpAdicionaisExtras,
            grpMolhosBurguer,
            grpRetirarBurguer);

        var products = new List<Product>
        {
            // Taças Especiais
            CreateProduct(
                catTacas.Id,
                "Morango do Amor",
                "Taça especial preparada na hora. 250ml (R$ 12), 350ml (R$ 15) ou 500ml (R$ 25).",
                12.00m,
                5.00m,
                "/images/products/morango-do-amor.jpg",
                1,
                grpTamanhoTaca, grpConfeitos, grpCaldas, grpAdicionaisExtras),
            CreateProduct(
                catTacas.Id,
                "Creme de Amora",
                "Creme especial de amora feito na hora. 250ml (R$ 12), 350ml (R$ 15) ou 500ml (R$ 25).",
                12.00m,
                5.00m,
                "/images/products/creme-de-amora.jpg",
                2,
                grpTamanhoTaca, grpConfeitos, grpCaldas, grpAdicionaisExtras),
            CreateProduct(
                catTacas.Id,
                "Açaí Batido",
                "Açaí batido cremoso na hora. 250ml (R$ 10), 350ml (R$ 15) ou 500ml (R$ 25).",
                10.00m,
                4.20m,
                "/images/products/acai-batido.jpg",
                3,
                grpTamanhoAcai, grpConfeitos, grpCaldas, grpAdicionaisExtras),

            // Copos e Potes Para Viagem
            CreateProduct(
                catViagem.Id,
                "Copo 400ml Para Viagem",
                "Copo lacrado 400ml para levar com você.",
                20.00m,
                8.00m,
                "/images/products/potes-viagem.jpg",
                1,
                grpSaborViagem, grpConfeitos, grpCaldas, grpAdicionaisExtras),
            CreateProduct(
                catViagem.Id,
                "Copo 500ml Para Viagem",
                "Copo lacrado 500ml para levar com você.",
                25.00m,
                10.00m,
                "/images/products/potes-viagem.jpg",
                2,
                grpSaborViagem, grpConfeitos, grpCaldas, grpAdicionaisExtras),
            CreateProduct(
                catViagem.Id,
                "Pote 750ml Para Viagem",
                "Pote lacrado 750ml para levar e compartilhar.",
                30.00m,
                12.50m,
                "/images/products/potes-viagem.jpg",
                3,
                grpSaborViagem, grpConfeitos, grpCaldas, grpAdicionaisExtras),
            CreateProduct(
                catViagem.Id,
                "Pote 1 Litro Para Viagem",
                "Pote família 1 Litro lacrado para viagem.",
                45.00m,
                18.50m,
                "/images/products/potes-viagem.jpg",
                4,
                grpSaborViagem, grpConfeitos, grpCaldas, grpAdicionaisExtras),

            // Mister Burguer
            CreateProduct(
                catBurguer.Id,
                "Mister Burguer 01",
                "Pão de Brioche, 01 Smash 200g, Bacon, Queijo Cheddar, Alface, Tomate, Cebola roxa e Molho especial. Grátis: 01 Guaravita!",
                35.00m,
                14.00m,
                "/images/products/mister-burguer-01.jpg",
                1,
                grpMolhosBurguer, grpRetirarBurguer),
            CreateProduct(
                catBurguer.Id,
                "Mister Burguer 02",
                "Pão de Brioche, 02 Smash 200g cada, Bacon, Queijo Cheddar, Alface, Tomate, Cebola roxa e Molho especial. Grátis: 01 Guaravita!",
                50.00m,
                20.00m,
                "/images/products/mister-burguer-02.jpg",
                2,
                grpMolhosBurguer, grpRetirarBurguer),

            // Bebidas Quentes
            CreateProduct(catQuentes.Id, "Cappuccino", "Bebida quente cremosa preparada na hora.", 10.00m, 3.00m, "/images/products/juice.svg", 1),
            CreateProduct(catQuentes.Id, "Cappuccino Especial", "Versão especial mais cremosa e encorpada.", 15.00m, 4.50m, "/images/products/juice.svg", 2),
            CreateProduct(catQuentes.Id, "Moccaccino", "Combinação clássica de café, leite e chocolate.", 10.00m, 3.00m, "/images/products/juice.svg", 3),
            CreateProduct(catQuentes.Id, "Moccaccino Especial", "Moccaccino versão especial da casa.", 15.00m, 4.50m, "/images/products/juice.svg", 4),
            CreateProduct(catQuentes.Id, "Chocotino", "Chocolate quente cremoso.", 10.00m, 3.00m, "/images/products/juice.svg", 5),
            CreateProduct(catQuentes.Id, "Chocotino Especial", "Chocolate quente versão especial.", 15.00m, 4.50m, "/images/products/juice.svg", 6),
            CreateProduct(catQuentes.Id, "Leite Machiato", "Leite vaporizado com toque de café.", 10.00m, 3.00m, "/images/products/juice.svg", 7),
            CreateProduct(catQuentes.Id, "Leite Machiato Especial", "Leite Machiato versão especial.", 15.00m, 4.50m, "/images/products/juice.svg", 8),
            CreateProduct(catQuentes.Id, "Café", "Café tradicional passado na hora.", 10.00m, 2.50m, "/images/products/juice.svg", 9),
            CreateProduct(catQuentes.Id, "Cafézinho", "Dose rápida de café quentinho.", 6.00m, 1.50m, "/images/products/juice.svg", 10),
            CreateProduct(catQuentes.Id, "Café com Leite", "Café com leite quentinho na medida.", 10.00m, 2.50m, "/images/products/juice.svg", 11),

            // Bebidas Geladas
            CreateProduct(catGeladas.Id, "Coca Cola Lata", "Lata 350ml bem gelada.", 8.00m, 3.50m, "/images/products/soda.svg", 1),
            CreateProduct(catGeladas.Id, "Guaraná Antártica", "Lata 350ml bem gelada.", 8.00m, 3.50m, "/images/products/soda.svg", 2),
            CreateProduct(catGeladas.Id, "Dell Valle Lata", "Suco em lata bem gelado.", 8.00m, 3.50m, "/images/products/juice.svg", 3),
            CreateProduct(catGeladas.Id, "Matte Leão", "Chá gelado refrescante.", 5.00m, 2.20m, "/images/products/juice.svg", 4),
            CreateProduct(catGeladas.Id, "Água com Gás", "Garrafa bem gelada.", 4.00m, 1.40m, "/images/products/water.svg", 5),
            CreateProduct(catGeladas.Id, "Água", "Água mineral sem gás gelada.", 3.00m, 1.00m, "/images/products/water.svg", 6),
            CreateProduct(catGeladas.Id, "Guaravita", "Copinho Guaravita bem gelado.", 3.00m, 1.20m, "/images/products/juice.svg", 7)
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
            ThemePreset = "creme-gourmet",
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

    private static CustomizationGroup CreateCaldasGroup() => new()
    {
        Name = "Caldas",
        Description = "Escolha a cobertura do seu copo ou taça",
        IsRequired = false,
        MinSelections = 0,
        MaxSelections = 3,
        DisplayOrder = 5,
        IsActive = true,
        Options =
        {
            new CustomizationOption { Name = "Calda de Morango", PriceDelta = 0m, DisplayOrder = 1 },
            new CustomizationOption { Name = "Calda de Chocolate", PriceDelta = 0m, DisplayOrder = 2 },
            new CustomizationOption { Name = "Leite Condensado", PriceDelta = 0m, DisplayOrder = 3 },
            new CustomizationOption { Name = "Calda de Uva", PriceDelta = 0m, DisplayOrder = 4 },
            new CustomizationOption { Name = "Sem calda", PriceDelta = 0m, DisplayOrder = 5 }
        }
    };

    private static async Task EnsureCaldasGroupAsync(OrderFlowDbContext db, CancellationToken ct)
    {
        var hasMisterMCategories = await db.Categories.AnyAsync(c => c.Name == "Taças Especiais", ct);
        var hasCaldas = await db.CustomizationGroups.AnyAsync(g => g.Name == "Caldas", ct);
        if (!hasMisterMCategories || hasCaldas)
        {
            return;
        }

        var grpCaldas = CreateCaldasGroup();
        db.CustomizationGroups.Add(grpCaldas);

        var targetProducts = await db.Products
            .Include(p => p.Category)
            .Include(p => p.ProductCustomizationGroups)
            .Where(p =>
                p.Category.Name == "Taças Especiais" ||
                p.Category.Name == "Copos e Potes Para Viagem")
            .ToListAsync(ct);

        foreach (var product in targetProducts)
        {
            var nextOrder = product.ProductCustomizationGroups.Count > 0
                ? product.ProductCustomizationGroups.Max(x => x.DisplayOrder) + 1
                : 1;
            db.ProductCustomizationGroups.Add(new ProductCustomizationGroup
            {
                ProductId = product.Id,
                CustomizationGroupId = grpCaldas.Id,
                DisplayOrder = nextOrder
            });
        }

        await db.SaveChangesAsync(ct);
    }
}
