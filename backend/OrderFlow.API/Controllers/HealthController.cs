using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OrderFlow.Application.Interfaces;

namespace OrderFlow.API.Controllers;

[ApiController]
[Route("api/health")]
[AllowAnonymous]
public class HealthController : ControllerBase
{
    private readonly IOrderFlowDbContext _db;

    public HealthController(IOrderFlowDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        try
        {
            var canConnect = await _db.CanConnectAsync(ct);
            if (!canConnect)
            {
                return StatusCode(
                    StatusCodes.Status503ServiceUnavailable,
                    new { status = "degraded", database = "disconnected", timestamp = DateTimeOffset.UtcNow });
            }

            return Ok(new { status = "ok", database = "connected", timestamp = DateTimeOffset.UtcNow });
        }
        catch
        {
            return StatusCode(
                StatusCodes.Status503ServiceUnavailable,
                new { status = "degraded", database = "disconnected", timestamp = DateTimeOffset.UtcNow });
        }
    }
}
