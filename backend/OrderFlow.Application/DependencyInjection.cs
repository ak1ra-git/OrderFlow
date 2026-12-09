using Microsoft.Extensions.DependencyInjection;
using OrderFlow.Application.Services;

namespace OrderFlow.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<MenuService>();
        services.AddScoped<OrderService>();
        services.AddScoped<ReportService>();
        services.AddScoped<ExpenseService>();
        return services;
    }
}
