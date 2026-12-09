using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Services;

namespace OrderFlow.API.Controllers;

[ApiController]
[Route("api")]
[AllowAnonymous]
public class MenuController : ControllerBase
{
    private readonly MenuService _menuService;

    public MenuController(MenuService menuService)
    {
        _menuService = menuService;
    }

    [HttpGet("tables")]
    public async Task<ActionResult<IReadOnlyList<TableDto>>> GetTables(CancellationToken ct)
    {
        return Ok(await _menuService.GetTablesAsync(ct));
    }

    [HttpGet("menu")]
    public async Task<ActionResult<MenuResponseDto>> GetPublicMenu(CancellationToken ct)
    {
        return Ok(await _menuService.GetPublicMenuAsync(ct));
    }
}
