using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using OrderFlow.Application.DTOs;
using OrderFlow.Application.Interfaces;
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
    private readonly AdminAuthOptions _options;

    public AdminAuthService(IOptions<AdminAuthOptions> options)
    {
        _options = options.Value;
    }

    public AdminLoginResponse Login(string password)
    {
        if (string.IsNullOrEmpty(password))
        {
            throw new DomainException("Informe a senha administrativa.", 401);
        }

        var expectedHash = SHA256.HashData(Encoding.UTF8.GetBytes(_options.Password));
        var providedHash = SHA256.HashData(Encoding.UTF8.GetBytes(password));

        if (!CryptographicOperations.FixedTimeEquals(expectedHash, providedHash))
        {
            throw new DomainException("Senha administrativa incorreta.", 401);
        }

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
