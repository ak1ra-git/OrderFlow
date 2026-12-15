using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Interfaces;

namespace OrderFlow.API.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly IAdminAuthService _authService;

    public AuthController(IAdminAuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("AdminLogin")]
    public async Task<ActionResult<AdminLoginResponse>> Login(
        [FromBody] AdminLoginRequest request,
        CancellationToken ct)
    {
        var response = await _authService.LoginAsync(request.Password, ct);
        return Ok(response);
    }

    [HttpPost("change-password")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<AdminLoginResponse>> ChangePassword(
        [FromBody] ChangeAdminPasswordRequest request,
        CancellationToken ct)
    {
        var response = await _authService.ChangePasswordAsync(
            request.CurrentPassword,
            request.NewPassword,
            ct);
        return Ok(response);
    }

    [HttpGet("me")]
    [Authorize(Roles = "Admin")]
    public IActionResult Me()
    {
        return Ok(new { authenticated = true, role = "Admin" });
    }
}
