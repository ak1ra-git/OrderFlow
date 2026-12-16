namespace OrderFlow.Domain.Entities;

public class StoreSettings
{
    public int Id { get; set; } = 1;
    public string StoreName { get; set; } = "OrderFlow";
    public string? Subtitle { get; set; } = "Sistema Digital de Pedidos";
    public bool IsAcceptingOrders { get; set; } = true;
    public string ThemePreset { get; set; } = "creme-gourmet";
    public string? AdminPasswordHash { get; set; }
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
