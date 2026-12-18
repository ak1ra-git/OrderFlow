using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using OrderFlow.Application.DTOs;
using OrderFlow.Domain.Enums;

namespace OrderFlow.Tests;

public class OrderFlowWebFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"orderflow_test_{Guid.NewGuid():N}.db");
    private readonly string _uploadsDir = Path.Combine(Path.GetTempPath(), $"orderflow_uploads_{Guid.NewGuid():N}");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Database:Provider"] = "Sqlite",
                ["Database:SqliteConnection"] = $"Data Source={_dbPath}",
                ["AdminAuth:Password"] = "test-secret-pass",
                ["AdminAuth:JwtSecret"] = "OrderFlow-Integration-Test-Jwt-Secret-Key-123456!",
                ["Cloudinary:LocalFallbackDirectory"] = _uploadsDir
            });
        });
    }

    public Task InitializeAsync() => Task.CompletedTask;

    public new async Task DisposeAsync()
    {
        await base.DisposeAsync();
        if (File.Exists(_dbPath))
        {
            try { File.Delete(_dbPath); } catch { /* ignore locked file on Windows */ }
        }
        if (Directory.Exists(_uploadsDir))
        {
            try { Directory.Delete(_uploadsDir, recursive: true); } catch { /* ignore cleanup error */ }
        }
    }
}

public class OrderFlowApiTests : IClassFixture<OrderFlowWebFactory>
{
    private readonly OrderFlowWebFactory _factory;
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    public OrderFlowApiTests(OrderFlowWebFactory factory)
    {
        _factory = factory;
    }

    private async Task<HttpClient> CreateAdminClientAsync()
    {
        var client = _factory.CreateClient();
        var loginResp = await client.PostAsJsonAsync("/api/auth/login", new AdminLoginRequest("test-secret-pass"));
        loginResp.EnsureSuccessStatusCode();
        var login = await loginResp.Content.ReadFromJsonAsync<AdminLoginResponse>(JsonOptions);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", login!.Token);
        return client;
    }

    [Fact]
    public async Task PublicTablesAndMenu_AreSeededCorrectly()
    {
        var client = _factory.CreateClient();

        var tables = await client.GetFromJsonAsync<List<TableDto>>("/api/tables", JsonOptions);
        Assert.NotNull(tables);
        Assert.Equal(6, tables!.Count);
        Assert.Equal(4, tables.Count(t => t.Area == TableArea.Interna));
        Assert.Equal(2, tables.Count(t => t.Area == TableArea.Externa));

        var menu = await client.GetFromJsonAsync<MenuResponseDto>("/api/menu", JsonOptions);
        Assert.NotNull(menu);
        Assert.True(menu!.Categories.Count >= 4);
        Assert.True(menu.Products.Count >= 10);
    }

    [Fact]
    public async Task AdminEndpoints_RequireAuthentication()
    {
        var client = _factory.CreateClient();

        var ordersResp = await client.GetAsync("/api/admin/orders");
        Assert.Equal(HttpStatusCode.Unauthorized, ordersResp.StatusCode);

        var badLogin = await client.PostAsJsonAsync("/api/auth/login", new AdminLoginRequest("wrong-password"));
        Assert.Equal(HttpStatusCode.Unauthorized, badLogin.StatusCode);
    }

    [Fact]
    public async Task CreateOrder_PreservesPriceSnapshot_And_AppliesCustomizationDeltas()
    {
        var publicClient = _factory.CreateClient();
        var adminClient = await CreateAdminClientAsync();

        var menu = await publicClient.GetFromJsonAsync<MenuResponseDto>("/api/menu", JsonOptions);
        var acai = menu!.Products.First(p => p.Name.Contains("Açaí Batido"));
        var extraOption = acai.CustomizationGroups
            .SelectMany(g => g.Options)
            .First(o => o.PriceDelta > 0);

        var createReq = new CreateOrderRequest(
            TableId: 1,
            CustomerName: "Maria Silva",
            Notes: "Entregar rápido",
            Items: new[]
            {
                new CreateOrderItemRequest(
                    ProductId: acai.Id,
                    Quantity: 2,
                    Notes: "Sem colher",
                    CustomizationOptionIds: new[] { extraOption.Id })
            });

        var createResp = await publicClient.PostAsJsonAsync("/api/orders", createReq);
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var createdOrder = await createResp.Content.ReadFromJsonAsync<OrderDto>(JsonOptions);
        Assert.NotNull(createdOrder);

        var expectedTotal = (acai.Price + extraOption.PriceDelta) * 2;
        Assert.Equal(expectedTotal, createdOrder!.TotalAmount);
        Assert.Equal(OrderStatus.Recebido, createdOrder.Status);
        Assert.Equal(PaymentStatus.Pendente, createdOrder.PaymentStatus);

        // Update product price in admin and verify existing order keeps original snapshot
        var updateProdResp = await adminClient.PutAsJsonAsync($"/api/admin/products/{acai.Id}",
            new UpsertProductRequest(
                acai.CategoryId,
                acai.Name,
                acai.Description,
                acai.Price + 10m,
                acai.ImageUrl,
                acai.IsAvailable,
                acai.DisplayOrder,
                acai.CustomizationGroups.Select(g => g.Id).ToList()));
        updateProdResp.EnsureSuccessStatusCode();

        var fetchedOrder = await adminClient.GetFromJsonAsync<OrderDto>($"/api/admin/orders/{createdOrder.Id}", JsonOptions);
        Assert.Equal(expectedTotal, fetchedOrder!.TotalAmount);
        Assert.Equal(acai.Price, fetchedOrder.Items.Single().UnitPrice);
    }

    [Fact]
    public async Task OrderLifecycle_CancellationAndEffectiveRevenueRules_WorkAsSpecified()
    {
        var publicClient = _factory.CreateClient();
        var adminClient = await CreateAdminClientAsync();

        var menu = await publicClient.GetFromJsonAsync<MenuResponseDto>("/api/menu", JsonOptions);
        var product = menu!.Products.First(p => p.CustomizationGroups.Count == 0);

        // Create two orders
        var order1Resp = await publicClient.PostAsJsonAsync("/api/orders", new CreateOrderRequest(
            TableId: 2,
            CustomerName: "João",
            Notes: null,
            Items: new[] { new CreateOrderItemRequest(product.Id, 2, null, Array.Empty<Guid>()) },
            PaymentMethod: PaymentMethod.Pix,
            ConsumptionType: ConsumptionType.ParaLevar));
        order1Resp.EnsureSuccessStatusCode();
        var order1 = (await order1Resp.Content.ReadFromJsonAsync<OrderDto>(JsonOptions))!;
        Assert.Equal(PaymentMethod.Pix, order1.PaymentMethod);
        Assert.Equal(ConsumptionType.ParaLevar, order1.ConsumptionType);

        var order2Resp = await publicClient.PostAsJsonAsync("/api/orders", new CreateOrderRequest(
            TableId: 5,
            CustomerName: "Ana",
            Notes: null,
            Items: new[] { new CreateOrderItemRequest(product.Id, 1, null, Array.Empty<Guid>()) }));
        order2Resp.EnsureSuccessStatusCode();
        var order2 = (await order2Resp.Content.ReadFromJsonAsync<OrderDto>(JsonOptions))!;

        // Empty cancellation reason must fail
        var badCancel = await adminClient.PostAsJsonAsync(
            $"/api/admin/orders/{order2.Id}/cancel",
            new CancelOrderRequest("   "));
        Assert.Equal(HttpStatusCode.BadRequest, badCancel.StatusCode);

        // Cancel order 2 with valid reason
        var okCancel = await adminClient.PostAsJsonAsync(
            $"/api/admin/orders/{order2.Id}/cancel",
            new CancelOrderRequest("Cliente desistiu"));
        okCancel.EnsureSuccessStatusCode();
        var canceledOrder = (await okCancel.Content.ReadFromJsonAsync<OrderDto>(JsonOptions))!;
        Assert.Equal(OrderStatus.Cancelado, canceledOrder.Status);
        Assert.Equal("Cliente desistiu", canceledOrder.CancellationReason);

        // Transition order 1 to Pronto and Paid
        var readyResp = await adminClient.PatchAsJsonAsync(
            $"/api/admin/orders/{order1.Id}/status",
            new UpdateOrderStatusRequest(OrderStatus.Pronto));
        readyResp.EnsureSuccessStatusCode();

        var paidResp = await adminClient.PatchAsJsonAsync(
            $"/api/admin/orders/{order1.Id}/payment",
            new UpdatePaymentStatusRequest(PaymentStatus.Pago));
        paidResp.EnsureSuccessStatusCode();
        var paidOrder = (await paidResp.Content.ReadFromJsonAsync<OrderDto>(JsonOptions))!;
        Assert.Equal(PaymentMethod.Pix, paidOrder.PaymentMethod);

        // Financial summary should count order1 in PaidRevenue and NOT order2
        var summary = await adminClient.GetFromJsonAsync<FinancialSummaryDto>(
            "/api/admin/reports/financial",
            JsonOptions);
        Assert.NotNull(summary);
        Assert.True(summary!.PaidRevenue >= order1.TotalAmount);
        Assert.True(summary.CanceledOrdersCount >= 1);
        Assert.Contains(summary.PaymentBreakdown, b => b.Method == PaymentMethod.Pix && b.TotalAmount >= order1.TotalAmount);
        Assert.NotEmpty(summary.HourlyMovement);
    }

    [Fact]
    public async Task TableManagement_ExpensesAndProfitCalculation_WorkCorrectly()
    {
        var publicClient = _factory.CreateClient();
        var adminClient = await CreateAdminClientAsync();

        // Create Table 07, then toggle it inactive
        var createTableResp = await adminClient.PostAsJsonAsync(
            "/api/admin/tables",
            new UpsertTableRequest(7, "Mesa 07", TableArea.Externa, true));
        Assert.Equal(HttpStatusCode.Created, createTableResp.StatusCode);
        var createdTable = (await createTableResp.Content.ReadFromJsonAsync<TableDto>(JsonOptions))!;

        var publicTables = await publicClient.GetFromJsonAsync<List<TableDto>>("/api/tables", JsonOptions);
        Assert.Contains(publicTables!, t => t.Number == 7);

        var toggleResp = await adminClient.PatchAsync($"/api/admin/tables/{createdTable.Id}/toggle", null);
        toggleResp.EnsureSuccessStatusCode();

        var publicTablesAfterToggle = await publicClient.GetFromJsonAsync<List<TableDto>>("/api/tables", JsonOptions);
        Assert.DoesNotContain(publicTablesAfterToggle!, t => t.Number == 7);

        // Create product with known price & cost, order it, pay it via Dinheiro, add expense, verify profit
        var categories = await adminClient.GetFromJsonAsync<List<CategoryDto>>("/api/admin/categories", JsonOptions);
        var cat = categories!.First();

        var prodResp = await adminClient.PostAsJsonAsync("/api/admin/products", new UpsertProductRequest(
            CategoryId: cat.Id,
            Name: "Produto Teste Lucro",
            Description: null,
            Price: 20.00m,
            ImageUrl: null,
            IsAvailable: true,
            DisplayOrder: 99,
            CustomizationGroupIds: Array.Empty<Guid>(),
            CostPrice: 8.00m));
        prodResp.EnsureSuccessStatusCode();
        var prod = (await prodResp.Content.ReadFromJsonAsync<ProductDto>(JsonOptions))!;

        var orderResp = await publicClient.PostAsJsonAsync("/api/orders", new CreateOrderRequest(
            TableId: 1,
            CustomerName: "Lucas",
            Notes: null,
            Items: new[] { new CreateOrderItemRequest(prod.Id, 2, null, Array.Empty<Guid>()) }));
        orderResp.EnsureSuccessStatusCode();
        var order = (await orderResp.Content.ReadFromJsonAsync<OrderDto>(JsonOptions))!;

        await adminClient.PatchAsJsonAsync(
            $"/api/admin/orders/{order.Id}/payment",
            new UpdatePaymentStatusRequest(PaymentStatus.Pago, PaymentMethod.Dinheiro));

        var todayLocal = DateOnly.FromDateTime(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromMinutes(-180)).DateTime);
        var expResp = await adminClient.PostAsJsonAsync("/api/admin/expenses", new UpsertExpenseRequest(
            Description: "Gelo e embalagens",
            Category: "Insumos",
            Amount: 10.00m,
            ExpenseDate: todayLocal,
            Notes: null));
        Assert.Equal(HttpStatusCode.Created, expResp.StatusCode);

        var summary = await adminClient.GetFromJsonAsync<FinancialSummaryDto>(
            $"/api/admin/reports/financial?fromDate={todayLocal:yyyy-MM-dd}&toDate={todayLocal:yyyy-MM-dd}",
            JsonOptions);
        Assert.NotNull(summary);
        Assert.True(summary!.EstimatedProductCost >= 16.00m);
        Assert.Equal(10.00m, summary.TotalExpenses);
        Assert.Equal(summary.PaidRevenue - summary.EstimatedProductCost, summary.EstimatedGrossProfit);
        Assert.Equal(summary.EstimatedGrossProfit - summary.TotalExpenses, summary.EstimatedNetProfit);
        Assert.NotEmpty(summary.LeastSellingProducts);
    }

    [Fact]
    public async Task StoreSettings_PauseOrders_And_BackupCsvExport_WorkCorrectly()
    {
        var publicClient = _factory.CreateClient();
        var adminClient = await CreateAdminClientAsync();

        var initialStore = await publicClient.GetFromJsonAsync<StoreSettingsDto>("/api/store", JsonOptions);
        Assert.NotNull(initialStore);
        Assert.True(initialStore!.IsAcceptingOrders);

        // Update store name to Mister M, set theme, and pause orders
        var updateResp = await adminClient.PutAsJsonAsync(
            "/api/admin/store",
            new UpdateStoreSettingsRequest("Mister M", "Lanchonete & Açaíteria", false, "amarelo-solar"));
        updateResp.EnsureSuccessStatusCode();
        var updatedStore = await updateResp.Content.ReadFromJsonAsync<StoreSettingsDto>(JsonOptions);
        Assert.Equal("amarelo-solar", updatedStore?.ThemePreset);

        var menu = await publicClient.GetFromJsonAsync<MenuResponseDto>("/api/menu", JsonOptions);
        var product = menu!.Products.First(p => p.CustomizationGroups.Count == 0);

        var pausedOrderResp = await publicClient.PostAsJsonAsync("/api/orders", new CreateOrderRequest(
            TableId: 1,
            CustomerName: "Teste Pausado",
            Notes: null,
            Items: new[] { new CreateOrderItemRequest(product.Id, 1, null, Array.Empty<Guid>()) }));
        Assert.Equal(HttpStatusCode.Conflict, pausedOrderResp.StatusCode);

        // Re-enable orders
        var resumeResp = await adminClient.PutAsJsonAsync(
            "/api/admin/store",
            new UpdateStoreSettingsRequest("Mister M", "Lanchonete & Açaíteria", true));
        resumeResp.EnsureSuccessStatusCode();

        // Backup JSON & CSV export
        var backupResp = await adminClient.GetAsync("/api/admin/backup/export");
        backupResp.EnsureSuccessStatusCode();
        var backup = await backupResp.Content.ReadFromJsonAsync<OrderFlowBackupDto>(JsonOptions);
        Assert.NotNull(backup);
        Assert.Equal("Mister M", backup!.StoreSettings.StoreName);
        Assert.True(backup.Tables.Count >= 6);

        var csvResp = await adminClient.GetAsync("/api/admin/orders/export-csv");
        csvResp.EnsureSuccessStatusCode();
        var csvText = await csvResp.Content.ReadAsStringAsync();
        Assert.Contains("Numero;DataHora;Mesa;Area;Cliente;TipoConsumo;Status;", csvText);
    }

    [Fact]
    public async Task CreateOrder_RequiresCustomerNameAndValidTable()
    {
        var publicClient = _factory.CreateClient();
        var menu = await publicClient.GetFromJsonAsync<MenuResponseDto>("/api/menu", JsonOptions);
        var product = menu!.Products.First();

        var noNameResp = await publicClient.PostAsJsonAsync("/api/orders", new CreateOrderRequest(
            TableId: 1,
            CustomerName: "  ",
            Notes: null,
            Items: new[] { new CreateOrderItemRequest(product.Id, 1, null, Array.Empty<Guid>()) }));
        Assert.Equal(HttpStatusCode.BadRequest, noNameResp.StatusCode);

        var badTableResp = await publicClient.PostAsJsonAsync("/api/orders", new CreateOrderRequest(
            TableId: 99,
            CustomerName: "Carlos",
            Notes: null,
            Items: new[] { new CreateOrderItemRequest(product.Id, 1, null, Array.Empty<Guid>()) }));
        Assert.Equal(HttpStatusCode.BadRequest, badTableResp.StatusCode);
    }

    [Fact]
    public async Task Admin_CanChangePassword_AndLoginWithNewPassword()
    {
        await using var isolatedFactory = new OrderFlowWebFactory();
        var client = isolatedFactory.CreateClient();

        // Anonymous request is rejected
        var unauthResp = await client.PostAsJsonAsync(
            "/api/auth/change-password",
            new ChangeAdminPasswordRequest("test-secret-pass", "nova-senha-123"));
        Assert.Equal(HttpStatusCode.Unauthorized, unauthResp.StatusCode);

        // Login with configured initial password
        var loginResp = await client.PostAsJsonAsync(
            "/api/auth/login",
            new AdminLoginRequest("test-secret-pass"));
        loginResp.EnsureSuccessStatusCode();
        var loginData = await loginResp.Content.ReadFromJsonAsync<AdminLoginResponse>(JsonOptions);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", loginData!.Token);

        // Wrong current password returns 400
        var wrongCurrentResp = await client.PostAsJsonAsync(
            "/api/auth/change-password",
            new ChangeAdminPasswordRequest("errada", "nova-senha-123"));
        Assert.Equal(HttpStatusCode.BadRequest, wrongCurrentResp.StatusCode);

        // Too short new password returns 400
        var shortNewResp = await client.PostAsJsonAsync(
            "/api/auth/change-password",
            new ChangeAdminPasswordRequest("test-secret-pass", "123"));
        Assert.Equal(HttpStatusCode.BadRequest, shortNewResp.StatusCode);

        // Valid change succeeds and returns a fresh token
        var changeResp = await client.PostAsJsonAsync(
            "/api/auth/change-password",
            new ChangeAdminPasswordRequest("test-secret-pass", "misterm-2026"));
        changeResp.EnsureSuccessStatusCode();
        var changedData = await changeResp.Content.ReadFromJsonAsync<AdminLoginResponse>(JsonOptions);
        Assert.False(string.IsNullOrWhiteSpace(changedData?.Token));

        // Old password no longer works
        var oldLoginResp = await client.PostAsJsonAsync(
            "/api/auth/login",
            new AdminLoginRequest("test-secret-pass"));
        Assert.Equal(HttpStatusCode.Unauthorized, oldLoginResp.StatusCode);

        // New password works
        var newLoginResp = await client.PostAsJsonAsync(
            "/api/auth/login",
            new AdminLoginRequest("misterm-2026"));
        newLoginResp.EnsureSuccessStatusCode();

        // Store settings public endpoint and backup never expose AdminPasswordHash
        var storeJson = await client.GetStringAsync("/api/store");
        Assert.DoesNotContain("AdminPasswordHash", storeJson, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("pbkdf2$", storeJson, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Admin_CanUploadValidProductImage_AndRejectsInvalidFile()
    {
        var publicClient = _factory.CreateClient();
        var pngBytes = new byte[]
        {
            0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
            0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52
        };

        // Anonymous upload is rejected
        using (var anonForm = new MultipartFormDataContent())
        {
            var content = new ByteArrayContent(pngBytes);
            content.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            anonForm.Add(content, "file", "morango.png");
            var anonResp = await publicClient.PostAsync("/api/admin/uploads/image", anonForm);
            Assert.Equal(HttpStatusCode.Unauthorized, anonResp.StatusCode);
        }

        var adminClient = await CreateAdminClientAsync();

        // Spoofed/invalid bytes rejected with 400
        using (var invalidForm = new MultipartFormDataContent())
        {
            var fakeContent = new ByteArrayContent("<script>alert(1)</script>"u8.ToArray());
            fakeContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            invalidForm.Add(fakeContent, "file", "fake.png");
            var invalidResp = await adminClient.PostAsync("/api/admin/uploads/image", invalidForm);
            Assert.Equal(HttpStatusCode.BadRequest, invalidResp.StatusCode);
        }

        // Valid PNG succeeds and is retrievable via static upload path
        using var validForm = new MultipartFormDataContent();
        var validContent = new ByteArrayContent(pngBytes);
        validContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        validForm.Add(validContent, "file", "morango.png");

        var uploadResp = await adminClient.PostAsync("/api/admin/uploads/image", validForm);
        uploadResp.EnsureSuccessStatusCode();
        var result = await uploadResp.Content.ReadFromJsonAsync<ImageUploadResultDto>(JsonOptions);
        Assert.NotNull(result);
        Assert.Equal("local", result!.Storage);
        Assert.Contains("/uploads/products/", result.Url);

        var uri = new Uri(result.Url);
        var fetchedResp = await publicClient.GetAsync(uri.AbsolutePath);
        fetchedResp.EnsureSuccessStatusCode();
        var fetchedBytes = await fetchedResp.Content.ReadAsByteArrayAsync();
        Assert.Equal(pngBytes, fetchedBytes);

        // Verify CLOUDINARY_URL parsing (raw and with CLOUDINARY_URL= prefix)
        var cloudinaryOpts = new OrderFlow.Infrastructure.Storage.CloudinaryOptions();
        cloudinaryOpts.ApplyCloudinaryUrl("CLOUDINARY_URL=\"cloudinary://123456789:super_secret@misterm_cloud\"");
        Assert.True(cloudinaryOpts.IsConfigured);
        Assert.Equal("123456789", cloudinaryOpts.ApiKey);
        Assert.Equal("super_secret", cloudinaryOpts.ApiSecret);
        Assert.Equal("misterm_cloud", cloudinaryOpts.CloudName);
    }

    [Fact]
    public async Task HealthEndpoint_ReportsDatabaseConnected()
    {
        var client = _factory.CreateClient();
        var resp = await client.GetAsync("/api/health");
        resp.EnsureSuccessStatusCode();

        using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync());
        Assert.Equal("ok", doc.RootElement.GetProperty("status").GetString());
        Assert.Equal("connected", doc.RootElement.GetProperty("database").GetString());
    }
}
