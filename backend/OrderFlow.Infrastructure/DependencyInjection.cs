using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using OrderFlow.Application.Interfaces;
using OrderFlow.Infrastructure.Auth;
using OrderFlow.Infrastructure.Persistence;

namespace OrderFlow.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.Configure<AdminAuthOptions>(options =>
        {
            var section = configuration.GetSection(AdminAuthOptions.SectionName);
            if (!string.IsNullOrWhiteSpace(section["Password"])) options.Password = section["Password"]!;
            if (!string.IsNullOrWhiteSpace(section["JwtSecret"])) options.JwtSecret = section["JwtSecret"]!;
            if (!string.IsNullOrWhiteSpace(section["Issuer"])) options.Issuer = section["Issuer"]!;
            if (!string.IsNullOrWhiteSpace(section["Audience"])) options.Audience = section["Audience"]!;
            if (int.TryParse(section["TokenHours"], out var hours)) options.TokenHours = hours;

            var envPassword = Environment.GetEnvironmentVariable("ADMIN_PASSWORD");
            if (!string.IsNullOrWhiteSpace(envPassword))
            {
                options.Password = envPassword;
            }

            var envSecret = Environment.GetEnvironmentVariable("JWT_SECRET");
            if (!string.IsNullOrWhiteSpace(envSecret))
            {
                options.JwtSecret = envSecret;
            }
        });

        services.AddDbContext<OrderFlowDbContext>((sp, options) =>
        {
            var config = sp.GetRequiredService<IConfiguration>();
            var databaseUrl = Environment.GetEnvironmentVariable("DATABASE_URL");
            var defaultConnection = config.GetConnectionString("DefaultConnection");
            var provider = config["Database:Provider"];

            var rawPostgres = !string.IsNullOrWhiteSpace(databaseUrl)
                ? databaseUrl
                : (string.Equals(provider, "Sqlite", StringComparison.OrdinalIgnoreCase) ? null : defaultConnection);

            if (!string.IsNullOrWhiteSpace(rawPostgres))
            {
                var pgConnectionString = ConnectionStringHelper.BuildPostgresConnectionString(rawPostgres);
                options.UseNpgsql(pgConnectionString);
            }
            else
            {
                var sqlitePath = config["Database:SqliteConnection"] ?? "Data Source=orderflow_dev.db";
                options.UseSqlite(sqlitePath);
            }
        });

        services.AddScoped<IOrderFlowDbContext>(sp => sp.GetRequiredService<OrderFlowDbContext>());
        services.AddScoped<IAdminAuthService, AdminAuthService>();

        return services;
    }
}
