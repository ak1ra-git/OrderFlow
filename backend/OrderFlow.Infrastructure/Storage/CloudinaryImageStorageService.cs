using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Interfaces;
using OrderFlow.Domain.Exceptions;

namespace OrderFlow.Infrastructure.Storage;

public class CloudinaryOptions
{
    public const string SectionName = "Cloudinary";
    public string? CloudName { get; set; }
    public string? ApiKey { get; set; }
    public string? ApiSecret { get; set; }
    public string Folder { get; set; } = "orderflow/products";
    public string? LocalFallbackDirectory { get; set; }
    public bool IsCloudHosted { get; set; }

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(CloudName) &&
        !string.IsNullOrWhiteSpace(ApiKey) &&
        !string.IsNullOrWhiteSpace(ApiSecret);

    public void ApplyCloudinaryUrl(string? cloudinaryUrl)
    {
        if (string.IsNullOrWhiteSpace(cloudinaryUrl))
        {
            return;
        }

        var raw = cloudinaryUrl.Trim().Trim('"', '\'');
        if (raw.StartsWith("CLOUDINARY_URL=", StringComparison.OrdinalIgnoreCase))
        {
            raw = raw["CLOUDINARY_URL=".Length..].Trim().Trim('"', '\'');
        }

        const string prefix = "cloudinary://";
        if (!raw.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var remainder = raw[prefix.Length..].TrimEnd('/');
        var atIndex = remainder.LastIndexOf('@');
        if (atIndex <= 0 || atIndex >= remainder.Length - 1)
        {
            return;
        }

        var credentials = remainder[..atIndex];
        var cloudName = remainder[(atIndex + 1)..].Trim();
        var colonIndex = credentials.IndexOf(':');
        if (colonIndex <= 0 || colonIndex >= credentials.Length - 1 || string.IsNullOrWhiteSpace(cloudName))
        {
            return;
        }

        ApiKey = Uri.UnescapeDataString(credentials[..colonIndex].Trim());
        ApiSecret = Uri.UnescapeDataString(credentials[(colonIndex + 1)..].Trim());
        CloudName = cloudName;
    }
}

public class CloudinaryImageStorageService : IImageStorageService
{
    private const long MaxFileSizeBytes = 5 * 1024 * 1024;
    private static readonly HashSet<string> AllowedContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
        "image/gif"
    };

    private readonly HttpClient _httpClient;
    private readonly CloudinaryOptions _options;
    private readonly ILogger<CloudinaryImageStorageService> _logger;

    public CloudinaryImageStorageService(
        HttpClient httpClient,
        IOptions<CloudinaryOptions> options,
        ILogger<CloudinaryImageStorageService> logger)
    {
        _httpClient = httpClient;
        _options = options.Value;
        _logger = logger;
    }

    public async Task<ImageUploadResultDto> UploadProductImageAsync(
        Stream fileStream,
        string fileName,
        string contentType,
        long length,
        CancellationToken ct = default)
    {
        if (length <= 0)
        {
            throw new DomainException("Selecione uma imagem válida para enviar.", 400);
        }

        if (length > MaxFileSizeBytes)
        {
            throw new DomainException("A imagem deve ter no máximo 5 MB.", 400);
        }

        if (!string.IsNullOrWhiteSpace(contentType) && !AllowedContentTypes.Contains(contentType))
        {
            throw new DomainException("Formato inválido. Envie uma imagem JPG, PNG, WebP ou GIF.", 400);
        }

        await using var buffer = new MemoryStream();
        await fileStream.CopyToAsync(buffer, ct);
        var bytes = buffer.ToArray();

        if (bytes.Length == 0 || bytes.Length > MaxFileSizeBytes)
        {
            throw new DomainException("A imagem enviada é inválida ou excede 5 MB.", 400);
        }

        var detectedExtension = DetectImageExtension(bytes);
        if (detectedExtension is null)
        {
            throw new DomainException("Arquivo não reconhecido como imagem JPG, PNG, WebP ou GIF.", 400);
        }

        if (_options.IsConfigured)
        {
            return await UploadToCloudinaryAsync(bytes, detectedExtension, contentType, ct);
        }

        if (_options.IsCloudHosted)
        {
            throw new DomainException(
                "Upload na nuvem não configurado. Configure a variável CLOUDINARY_URL no servidor ou cole a URL da imagem manualmente.",
                503);
        }

        return await SaveLocallyAsync(bytes, detectedExtension, ct);
    }

    private async Task<ImageUploadResultDto> UploadToCloudinaryAsync(
        byte[] bytes,
        string extension,
        string contentType,
        CancellationToken ct)
    {
        var cloudName = _options.CloudName!.Trim();
        var apiKey = _options.ApiKey!.Trim();
        var apiSecret = _options.ApiSecret!.Trim();

        if (apiSecret.Contains('*') || apiSecret.Contains('<') || cloudName.Contains('<'))
        {
            throw new DomainException(
                "A CLOUDINARY_URL parece conter um placeholder ou asteriscos (***). No Cloudinary, revele o API Secret (ícone de olho) antes de copiar.",
                400);
        }

        var folder = string.IsNullOrWhiteSpace(_options.Folder) ? "orderflow/products" : _options.Folder.Trim();
        var timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();

        var paramsToSign = $"folder={folder}&timestamp={timestamp}{apiSecret}";
        var signatureBytes = SHA1.HashData(Encoding.UTF8.GetBytes(paramsToSign));
        var signature = Convert.ToHexStringLower(signatureBytes);

        var safeName = $"produto{extension}";

        using var form = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(bytes);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue(
            string.IsNullOrWhiteSpace(contentType) ? ExtensionToMime(extension) : contentType);
        form.Add(fileContent, "file", safeName);
        form.Add(new StringContent(apiKey), "api_key");
        form.Add(new StringContent(timestamp), "timestamp");
        form.Add(new StringContent(folder), "folder");
        form.Add(new StringContent(signature), "signature");

        var endpoint = $"https://api.cloudinary.com/v1_1/{Uri.EscapeDataString(cloudName)}/image/upload";
        using var response = await _httpClient.PostAsync(endpoint, form, ct);
        var json = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
        {
            var detail = ExtractCloudinaryErrorMessage(json);
            _logger.LogWarning(
                "Cloudinary upload falhou. Status={StatusCode}, Cloud={CloudName}, Detail={Detail}",
                (int)response.StatusCode,
                cloudName,
                detail);

            var detailText = string.IsNullOrWhiteSpace(detail)
                ? $"HTTP {(int)response.StatusCode}"
                : $"HTTP {(int)response.StatusCode}: {detail}";

            throw new DomainException(
                $"Não foi possível enviar a imagem para o Cloudinary ({detailText}). Verifique a variável CLOUDINARY_URL no Render.",
                502);
        }

        using var doc = JsonDocument.Parse(json);
        if (doc.RootElement.TryGetProperty("secure_url", out var secureUrlProp))
        {
            var url = secureUrlProp.GetString();
            if (!string.IsNullOrWhiteSpace(url))
            {
                return new ImageUploadResultDto(url, "cloudinary");
            }
        }

        throw new DomainException("Resposta inesperada ao enviar a imagem para o Cloudinary.", 502);
    }

    private async Task<ImageUploadResultDto> SaveLocallyAsync(
        byte[] bytes,
        string extension,
        CancellationToken ct)
    {
        var directory = _options.LocalFallbackDirectory;
        if (string.IsNullOrWhiteSpace(directory))
        {
            directory = Path.Combine(AppContext.BaseDirectory, "wwwroot", "uploads", "products");
        }

        Directory.CreateDirectory(directory);
        var savedName = $"{Guid.NewGuid():N}{extension}";
        var fullPath = Path.Combine(directory, savedName);
        await File.WriteAllBytesAsync(fullPath, bytes, ct);

        return new ImageUploadResultDto($"/uploads/products/{savedName}", "local");
    }

    private static string? DetectImageExtension(ReadOnlySpan<byte> bytes)
    {
        if (bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
        {
            return ".jpg";
        }

        if (bytes.Length >= 8 &&
            bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47 &&
            bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A)
        {
            return ".png";
        }

        if (bytes.Length >= 6 &&
            bytes[0] == 0x47 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x38 &&
            (bytes[4] == 0x37 || bytes[4] == 0x39) && bytes[5] == 0x61)
        {
            return ".gif";
        }

        if (bytes.Length >= 12 &&
            bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46 &&
            bytes[8] == 0x57 && bytes[9] == 0x45 && bytes[10] == 0x42 && bytes[11] == 0x50)
        {
            return ".webp";
        }

        return null;
    }

    private static string ExtensionToMime(string ext) => ext switch
    {
        ".jpg" => "image/jpeg",
        ".png" => "image/png",
        ".gif" => "image/gif",
        ".webp" => "image/webp",
        _ => "application/octet-stream"
    };

    private static string? ExtractCloudinaryErrorMessage(string json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return null;
        }

        try
        {
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.TryGetProperty("error", out var errorObj) &&
                errorObj.TryGetProperty("message", out var msgProp))
            {
                return msgProp.GetString();
            }
        }
        catch (JsonException)
        {
            // Ignore invalid JSON body
        }

        return null;
    }
}
