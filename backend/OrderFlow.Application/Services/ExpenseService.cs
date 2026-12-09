using Microsoft.EntityFrameworkCore;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Interfaces;
using OrderFlow.Domain.Entities;
using OrderFlow.Domain.Exceptions;

namespace OrderFlow.Application.Services;

public class ExpenseService
{
    private readonly IOrderFlowDbContext _db;

    public ExpenseService(IOrderFlowDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<ExpenseDto>> GetExpensesAsync(
        DateOnly? fromDate = null,
        DateOnly? toDate = null,
        CancellationToken ct = default)
    {
        var query = _db.Expenses.AsNoTracking().AsQueryable();

        if (fromDate.HasValue)
        {
            query = query.Where(e => e.ExpenseDate >= fromDate.Value);
        }

        if (toDate.HasValue)
        {
            query = query.Where(e => e.ExpenseDate <= toDate.Value);
        }

        var list = await query
            .OrderByDescending(e => e.ExpenseDate)
            .ThenByDescending(e => e.CreatedAt)
            .ToListAsync(ct);

        return list.Select(OrderMapper.ToDto).ToList();
    }

    public async Task<ExpenseDto> CreateExpenseAsync(UpsertExpenseRequest request, CancellationToken ct = default)
    {
        ValidateRequest(request);

        var expense = new Expense
        {
            Description = request.Description.Trim(),
            Category = string.IsNullOrWhiteSpace(request.Category) ? "Geral" : request.Category.Trim(),
            Amount = request.Amount,
            ExpenseDate = request.ExpenseDate,
            Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim(),
            CreatedAt = DateTimeOffset.UtcNow
        };

        _db.Expenses.Add(expense);
        await _db.SaveChangesAsync(ct);

        return OrderMapper.ToDto(expense);
    }

    public async Task<ExpenseDto> UpdateExpenseAsync(
        Guid id,
        UpsertExpenseRequest request,
        CancellationToken ct = default)
    {
        ValidateRequest(request);

        var expense = await _db.Expenses.FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new DomainException("Despesa não encontrada.", 404);

        expense.Description = request.Description.Trim();
        expense.Category = string.IsNullOrWhiteSpace(request.Category) ? "Geral" : request.Category.Trim();
        expense.Amount = request.Amount;
        expense.ExpenseDate = request.ExpenseDate;
        expense.Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim();

        await _db.SaveChangesAsync(ct);

        return OrderMapper.ToDto(expense);
    }

    public async Task DeleteExpenseAsync(Guid id, CancellationToken ct = default)
    {
        var expense = await _db.Expenses.FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new DomainException("Despesa não encontrada.", 404);

        _db.Expenses.Remove(expense);
        await _db.SaveChangesAsync(ct);
    }

    private static void ValidateRequest(UpsertExpenseRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Description))
        {
            throw new DomainException("A descrição da despesa é obrigatória.", 400);
        }

        if (request.Amount <= 0)
        {
            throw new DomainException("O valor da despesa deve ser maior que zero.", 400);
        }
    }
}
