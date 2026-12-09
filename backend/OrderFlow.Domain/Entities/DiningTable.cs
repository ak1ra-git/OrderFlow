using OrderFlow.Domain.Enums;

namespace OrderFlow.Domain.Entities;

public class DiningTable
{
    public int Id { get; set; }
    public int Number { get; set; }
    public string Name { get; set; } = string.Empty;
    public TableArea Area { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<Order> Orders { get; set; } = new List<Order>();
}
