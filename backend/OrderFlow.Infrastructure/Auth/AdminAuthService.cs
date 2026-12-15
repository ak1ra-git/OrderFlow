using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Interfaces;
using OrderFlow.Domain.Entities;
using OrderFlow.Domain.Exceptions;

namespace OrderFlow.Infrastructure.Auth;

public class AdminAuthOptions
{
    public const string SectionName = "AdminAuth";
    public string Password { get; set; } = "orderflow123";
    public string JwtSecret { get; set; } = "OrderFlow-Dev-Secret-Key-Change-In-Production-2026!";
    public string Issuer { get; set; } = "OrderFlow.API";
    public string Audience { get; set; } = "OrderFlow.Admin";
    public int TokenHours { get; set; } = 12;
}

public class AdminAuthService : IAdminAuthService
{
    private const int SaltSize = 16;
    private const int KeySize = 32;
    private const int Iterations = 100_000;

    private readonly AdminAuthOptions _options;
    private readonly IOrderFlowDbContext _db;

    public AdminAuthService(IOptions<AdminAuthOptions> options, IOrderFlowDbContext db)
    {
        _options = options.Value;
        _db = db;
    }

    public async Task<AdminLoginResponse> LoginAsync(string password, CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(password))
        {
            throw new DomainException("Informe a senha administrativa.", 401);
        }

        var settings = await _db.StoreSettings
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == 1, ct);

        if (!VerifyAgainstStoreOrFallback(password, settings))
        {
            throw new DomainException("Senha administrativa incorreta.", 401);
        }

        return CreateTokenResponse();
    }

    public async Task<AdminLoginResponse> ChangePasswordAsync(
        string currentPassword,
        string newPassword,
        CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(currentPassword))
        {
            throw new DomainException("Informe a senha atual.", 400);
        }

        if (string.IsNullOrWhiteSpace(newPassword) || newPassword.Length < 6)
        {
            throw new DomainException("A nova senha deve ter pelo menos 6 caracteres.", 400);
        }

        if (newPassword.Length > 100)
        {
            throw new DomainException("A nova senha deve ter no máximo 100 caracteres.", 400);
        }

        var settings = await _db.StoreSettings.FirstOrDefaultAsync(s => s.Id == 1, ct);

        if (!VerifyAgainstStoreOrFallback(currentPassword, settings))
        {
            throw new DomainException("A senha atual está incorreta.", 400);
        }

        if (string.Equals(currentPassword, newPassword, StringComparison.Ordinal))
        {
            throw new DomainException("A nova senha deve ser diferente da senha atual.", 400);
        }

        var passwordHash = HashPassword(newPassword);
        var now = DateTimeOffset.UtcNow;

        if (settings is null)
        {
            settings = new StoreSettings
            {
                Id = 1,
                StoreName = "Mister M Gourmet",
                Subtitle = "Morango do Amor • Açaí & Burguer Artesanal",
                IsAcceptingOrders = true,
                AdminPasswordHash = passwordHash,
                UpdatedAt = now
            };
            _db.StoreSettings.Add(settings);
        }
        else
        {
            settings.AdminPasswordHash = passwordHash;
            settings.UpdatedAt = now;
        }

        await _db.SaveChangesAsync(ct);
        return CreateTokenResponse();
    }

    private bool VerifyAgainstStoreOrFallback(string password, StoreSettings? settings)
    {
        if (!string.IsNullOrWhiteSpace(settings?.AdminPasswordHash))
        {
            return VerifyPbkdf2Hash(password, settings.AdminPasswordHash);
        }

        var expectedHash = SHA256.HashData(Encoding.UTF8.GetBytes(_options.Password));
        var providedHash = SHA256.HashData(Encoding.UTF8.GetBytes(password));
        return CryptographicOperations.FixedTimeEquals(expectedHash, providedHash);
    }

    private static string HashPassword(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(SaltSize);
        var key = Rfc2898DeriveBytes.Pbkdf2(
            Encoding.UTF8.GetBytes(password),
            salt,
            Iterations,
            HashAlgorithmName.SHA256,
            KeySize);

        return $"pbkdf2${Iterations}${Convert.ToBase64String(salt)}${Convert.ToBase64String(key)}";
    }

    private static bool VerifyPbkdf2Hash(string password, string encodedHash)
    {
        var parts = encodedHash.Split('$');
        if (parts.Length != 4 || parts[0] != "pbkdf2")
        {
            return false;
        }

        if (!int.TryParse(parts[1], out var iterations) || iterations < 10_000)
        {
            return false;
        }

        try
        {
            var salt = Convert.FromBase64String(parts[2]);
            var expectedKey = Convert.FromBase64String(parts[3]);
            var actualKey = Rfc2898DeriveBytes.Pbkdf2(
                Encoding.UTF8.GetBytes(password),
                salt,
                iterations,
                HashAlgorithmName.SHA256,
                expectedKey.Length);

            return CryptographicOperations.FixedTimeEquals(expectedKey, actualKey);
        }
        catch (FormatException)
        {
            return false;
        }
    }

    private AdminLoginResponse CreateTokenResponse()
    {
        var now = DateTimeOffset.UtcNow;
        var expires = now.AddHours(_options.TokenHours > 0 ? _options.TokenHours : 12);
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.JwtSecret));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new[]
        {
            new Claim(ClaimTypes.Name, "Administrador"),
            new Claim(ClaimTypes.Role, "Admin"),
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        var token = new JwtSecurityToken(
            issuer: _options.Issuer,
            audience: _options.Audience,
            claims: claims,
            notBefore: now.UtcDateTime,
            expires: expires.UtcDateTime,
            signingCredentials: credentials);

        var tokenString = new JwtSecurityTokenHandler().WriteToken(token);
        return new AdminLoginResponse(tokenString, expires);
    }
}
