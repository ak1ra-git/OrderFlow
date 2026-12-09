namespace OrderFlow.Domain.Entities;

public class CustomizationGroup
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool IsRequired { get; set; }
    public int MinSelections { get; set; }
    public int MaxSelections { get; set; } = 1;
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<CustomizationOption> Options { get; set; } = new List<CustomizationOption>();
    public ICollection<ProductCustomizationGroup> ProductCustomizationGroups { get; set; } =
        new List<ProductCustomizationGroup>();
}

public class CustomizationOption
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CustomizationGroupId { get; set; }
    public CustomizationGroup CustomizationGroup { get; set; } = null!;
    public string Name { get; set; } = string.Empty;
    public decimal PriceDelta { get; set; }
    public bool IsAvailable { get; set; } = true;
    public int DisplayOrder { get; set; }
}

public class ProductCustomizationGroup
{
    public Guid ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public Guid CustomizationGroupId { get; set; }
    public CustomizationGroup CustomizationGroup { get; set; } = null!;
    public int DisplayOrder { get; set; }
}
