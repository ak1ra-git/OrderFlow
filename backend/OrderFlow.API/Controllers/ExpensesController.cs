using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Services;

namespace OrderFlow.API.Controllers;

[ApiController]
[Route("api/admin/expenses")]
[Authorize(Roles = "Admin")]
public class ExpensesController : ControllerBase
{
    private readonly ExpenseService _expenseService;

    public ExpensesController(ExpenseService expenseService)
    {
        _expenseService = expenseService;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ExpenseDto>>> GetExpenses(
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        CancellationToken ct = default)
        => Ok(await _expenseService.GetExpensesAsync(fromDate, toDate, ct));

    [HttpPost]
    public async Task<ActionResult<ExpenseDto>> CreateExpense(
        [FromBody] UpsertExpenseRequest request,
        CancellationToken ct = default)
    {
        var created = await _expenseService.CreateExpenseAsync(request, ct);
        return Created($"/api/admin/expenses/{created.Id}", created);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<ExpenseDto>> UpdateExpense(
        Guid id,
        [FromBody] UpsertExpenseRequest request,
        CancellationToken ct = default)
        => Ok(await _expenseService.UpdateExpenseAsync(id, request, ct));

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteExpense(Guid id, CancellationToken ct = default)
    {
        await _expenseService.DeleteExpenseAsync(id, ct);
        return NoContent();
    }
}
