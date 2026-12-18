using System.Data.Common;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using OrderFlow.API.Hubs;
using OrderFlow.API.Middleware;
using OrderFlow.API.Services;
using OrderFlow.Application;
using OrderFlow.Application.Interfaces;
using OrderFlow.Infrastructure;
using OrderFlow.Infrastructure.Auth;
using OrderFlow.Infrastructure.Persistence;
using OrderFlow.Infrastructure.Storage;

var builder = WebApplication.CreateBuilder(args);

var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrWhiteSpace(port) && string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("ASPNETCORE_URLS")))
{
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
}

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddHttpClient<IImageStorageService, CloudinaryImageStorageService>();
builder.Services.PostConfigure<CloudinaryOptions>(options =>
{
    if (string.IsNullOrWhiteSpace(options.LocalFallbackDirectory))
    {
        options.LocalFallbackDirectory = Path.Combine(
            builder.Environment.ContentRootPath,
            "wwwroot",
            "uploads",
            "products");
    }
});

builder.Services.AddScoped<IOrderRealtimeNotifier, SignalROrderRealtimeNotifier>();

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

builder.Services.AddSignalR()
    .AddJsonProtocol(options =>
    {
        options.PayloadSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

builder.Services.AddOpenApi();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer();

builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
    .Configure<IOptions<AdminAuthOptions>>((jwtOptions, adminOptionsAccessor) =>
    {
        var authOptions = adminOptionsAccessor.Value;
        jwtOptions.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = authOptions.Issuer,
            ValidAudience = authOptions.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(authOptions.JwtSecret)),
            ClockSkew = TimeSpan.FromMinutes(1)
        };

        jwtOptions.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                var path = context.HttpContext.Request.Path;
                if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs/orders"))
                {
                    context.Token = accessToken;
                }
                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddAuthorization();

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, token) =>
    {
        context.HttpContext.Response.ContentType = "application/json";
        var isLogin = context.HttpContext.Request.Path.StartsWithSegments("/api/auth/login");
        var message = isLogin
            ? "Muitas tentativas de login. Aguarde um minuto e tente novamente."
            : "Muitos pedidos enviados em sequência. Aguarde alguns segundos e tente novamente.";
        var payload = JsonSerializer.Serialize(new
        {
            error = message,
            statusCode = 429
        });
        await context.HttpContext.Response.WriteAsync(payload, token);
    };

    options.AddPolicy("AdminLogin", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 15,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));

    options.AddPolicy("CreateOrder", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 30,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});

var corsOriginsRaw = Environment.GetEnvironmentVariable("CORS_ORIGINS");
var allowedOrigins = !string.IsNullOrWhiteSpace(corsOriginsRaw)
    ? corsOriginsRaw.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
    : builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
      ?? new[] { "http://localhost:3000", "http://127.0.0.1:3000" };

builder.Services.AddCors(options =>
{
    options.AddPolicy("OrderFlowCors", policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var authOpts = scope.ServiceProvider.GetRequiredService<IOptions<AdminAuthOptions>>().Value;
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();

    if (app.Environment.IsProduction())
    {
        var defaults = new AdminAuthOptions();
        var usingDefaultPassword = authOpts.Password == defaults.Password;
        var usingWeakSecret = authOpts.JwtSecret == defaults.JwtSecret || authOpts.JwtSecret.Length < 32;
        var isCloudHosted =
            !string.IsNullOrEmpty(Environment.GetEnvironmentVariable("RENDER")) ||
            !string.IsNullOrEmpty(Environment.GetEnvironmentVariable("RAILWAY_ENVIRONMENT")) ||
            string.Equals(Environment.GetEnvironmentVariable("REQUIRE_STRICT_SECRETS"), "true", StringComparison.OrdinalIgnoreCase);

        if (usingDefaultPassword || usingWeakSecret)
        {
            if (isCloudHosted)
            {
                throw new InvalidOperationException(
                    "Segurança de produção: defina variáveis de ambiente ADMIN_PASSWORD (diferente do padrão) e JWT_SECRET (mínimo 32 caracteres).");
            }
            logger.LogWarning(
                "AVISO DE SEGURANÇA: ADMIN_PASSWORD ou JWT_SECRET ainda está usando valores padrão de desenvolvimento.");
        }
    }

    var db = scope.ServiceProvider.GetRequiredService<OrderFlowDbContext>();
    if (db.Database.IsNpgsql())
    {
        await EnsureInitialMigrationBaselineAsync(db);
        await db.Database.MigrateAsync();
    }
    else
    {
        await db.Database.EnsureCreatedAsync();
    }

    await DatabaseSeeder.SeedAsync(db);
}

app.UseForwardedHeaders();

app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    await next();
});

app.UseMiddleware<DomainExceptionMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors("OrderFlowCors");

var cloudinaryOpts = app.Services.GetRequiredService<IOptions<CloudinaryOptions>>().Value;
if (!cloudinaryOpts.IsCloudHosted && !string.IsNullOrWhiteSpace(cloudinaryOpts.LocalFallbackDirectory))
{
    Directory.CreateDirectory(cloudinaryOpts.LocalFallbackDirectory);
    app.UseStaticFiles(new StaticFileOptions
    {
        FileProvider = new PhysicalFileProvider(cloudinaryOpts.LocalFallbackDirectory),
        RequestPath = "/uploads/products"
    });
}

app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<OrdersHub>("/hubs/orders");

app.Run();

static async Task EnsureInitialMigrationBaselineAsync(OrderFlowDbContext db)
{
    var conn = db.Database.GetDbConnection();
    var shouldClose = conn.State != System.Data.ConnectionState.Open;
    if (shouldClose)
    {
        await conn.OpenAsync();
    }

    try
    {
        await using var checkCmd = conn.CreateCommand();
        checkCmd.CommandText = """
            SELECT
                EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = '__EFMigrationsHistory') AS has_history,
                EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'dining_tables') AS has_tables;
            """;

        await using var reader = await checkCmd.ExecuteReaderAsync();
        if (await reader.ReadAsync())
        {
            var hasHistory = reader.GetBoolean(0);
            var hasTables = reader.GetBoolean(1);
            await reader.CloseAsync();

            if (!hasHistory && hasTables)
            {
                await using var baselineCmd = conn.CreateCommand();
                baselineCmd.CommandText = """
                    CREATE TABLE IF NOT EXISTS "__EFMigrationsHistory" (
                        "MigrationId" character varying(150) NOT NULL,
                        "ProductVersion" character varying(32) NOT NULL,
                        CONSTRAINT "PK___EFMigrationsHistory" PRIMARY KEY ("MigrationId")
                    );
                    INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
                    VALUES ('20261214133005_InitialCreate', '10.0.1')
                    ON CONFLICT DO NOTHING;
                    """;
                await baselineCmd.ExecuteNonQueryAsync();
            }
        }
    }
    finally
    {
        if (shouldClose)
        {
            await conn.CloseAsync();
        }
    }
}

public partial class Program { }
