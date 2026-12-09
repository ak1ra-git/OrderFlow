using System.Text.Json;
using OrderFlow.Domain.Exceptions;

namespace OrderFlow.API.Middleware;

public class DomainExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<DomainExceptionMiddleware> _logger;
    private readonly IHostEnvironment _env;

    public DomainExceptionMiddleware(
        RequestDelegate next,
        ILogger<DomainExceptionMiddleware> logger,
        IHostEnvironment env)
    {
        _next = next;
        _logger = logger;
        _env = env;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (DomainException ex)
        {
            context.Response.StatusCode = ex.StatusCode;
            context.Response.ContentType = "application/json";
            var payload = JsonSerializer.Serialize(new { error = ex.Message, statusCode = ex.StatusCode });
            await context.Response.WriteAsync(payload);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Erro inesperado ao processar requisição {Path}", context.Request.Path);
            context.Response.StatusCode = StatusCodes.Status500InternalServerError;
            context.Response.ContentType = "application/json";
            var message = _env.IsDevelopment()
                ? $"Erro interno: {ex.Message}"
                : "Ocorreu um erro interno ao processar sua solicitação.";
            var payload = JsonSerializer.Serialize(new { error = message, statusCode = 500 });
            await context.Response.WriteAsync(payload);
        }
    }
}
