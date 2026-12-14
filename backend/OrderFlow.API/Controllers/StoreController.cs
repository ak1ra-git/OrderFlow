using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Services;

namespace OrderFlow.API.Controllers;

[ApiController]
public class StoreController : ControllerBase
{
    private readonly StoreService _storeService;

    private static readonly JsonSerializerOptions BackupJsonOptions = new(JsonSerializerDefaults.Web)
    {
        WriteIndented = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public StoreController(StoreService storeService)
    {
        _storeService = storeService;
    }

    [HttpGet("api/store")]
    [AllowAnonymous]
    public async Task<ActionResult<StoreSettingsDto>> GetStoreSettings(CancellationToken ct)
        => Ok(await _storeService.GetSettingsAsync(ct));

    [HttpPut("api/admin/store")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<StoreSettingsDto>> UpdateStoreSettings(
        [FromBody] UpdateStoreSettingsRequest request,
        CancellationToken ct)
        => Ok(await _storeService.UpdateSettingsAsync(request, ct));

    [HttpGet("api/admin/backup/export")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> ExportBackup(CancellationToken ct)
    {
        var backup = await _storeService.ExportBackupAsync(ct);
        var json = JsonSerializer.Serialize(backup, BackupJsonOptions);
        var bytes = Encoding.UTF8.GetBytes(json);
        var fileName = $"orderflow-backup-{DateTime.UtcNow:yyyy-MM-dd-HHmm}.json";
        return File(bytes, "application/json", fileName);
    }
}
