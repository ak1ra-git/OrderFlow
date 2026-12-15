using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Interfaces;
using OrderFlow.Domain.Exceptions;

namespace OrderFlow.API.Controllers;

[ApiController]
[Route("api/admin/uploads")]
[Authorize(Roles = "Admin")]
public class UploadsController : ControllerBase
{
    private readonly IImageStorageService _imageStorage;

    public UploadsController(IImageStorageService imageStorage)
    {
        _imageStorage = imageStorage;
    }

    [HttpPost("image")]
    [RequestSizeLimit(5 * 1024 * 1024)]
    public async Task<ActionResult<ImageUploadResultDto>> UploadProductImage(
        IFormFile? file,
        CancellationToken ct)
    {
        if (file is null || file.Length == 0)
        {
            throw new DomainException("Selecione uma imagem para enviar.", 400);
        }

        await using var stream = file.OpenReadStream();
        var result = await _imageStorage.UploadProductImageAsync(
            stream,
            file.FileName,
            file.ContentType,
            file.Length,
            ct);

        if (result.Url.StartsWith('/'))
        {
            var absoluteUrl = $"{Request.Scheme}://{Request.Host}{result.Url}";
            return Ok(result with { Url = absoluteUrl });
        }

        return Ok(result);
    }
}
