using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Security.Claims;
using System.Text;
using CivicPortal.API.Data;
using CivicPortal.API.DTOs;
using CivicPortal.API.Middleware;
using CivicPortal.API.Models;
using CivicPortal.API.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace CivicPortal.API.Services;

public class AuthService(AppDbContext db, IConfiguration config) : IAuthService
{
    public async Task<AuthResponse> RegisterAsync(RegisterRequest request)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email == normalizedEmail))
        {
            throw new AppException("An account with this email address already exists.", (int)HttpStatusCode.Conflict);
        }

        if (request.WardId.HasValue && !await db.Wards.AnyAsync(w => w.Id == request.WardId.Value && w.IsActive))
        {
            throw new AppException("Selected ward does not exist or is inactive.");
        }

        var user = new User
        {
            FullName = request.FullName.Trim(),
            Email = normalizedEmail,
            Phone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
            Role = "Citizen",
            WardId = request.WardId,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        db.Users.Add(user);
        await db.SaveChangesAsync();

        var loaded = await db.Users.Include(u => u.Ward).FirstAsync(u => u.Id == user.Id);
        return CreateAuthResponse(loaded);
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest request)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var user = await db.Users
            .Include(u => u.Ward)
            .FirstOrDefaultAsync(u => u.Email == normalizedEmail);

        if (user is null || !user.IsActive || !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
        {
            throw new AppException("Invalid email or password.", (int)HttpStatusCode.Unauthorized);
        }

        return CreateAuthResponse(user);
    }

    public async Task<UserProfileDto?> GetProfileAsync(int userId)
    {
        var user = await db.Users
            .AsNoTracking()
            .Include(u => u.Ward)
            .FirstOrDefaultAsync(u => u.Id == userId);

        return user is null ? null : MapProfile(user);
    }

    public async Task<IReadOnlyList<OfficerSummaryDto>> GetOfficersAsync()
    {
        var officers = await db.Users
            .AsNoTracking()
            .Where(u => u.Role == "FieldOfficer" && u.IsActive)
            .OrderBy(u => u.FullName)
            .ToListAsync();

        var counts = await db.CivicIssues
            .AsNoTracking()
            .Where(i => i.AssignedOfficerId != null)
            .GroupBy(i => i.AssignedOfficerId!.Value)
            .Select(g => new
            {
                OfficerId = g.Key,
                Active = g.Count(x => x.Status == "Assigned" || x.Status == "InProgress" || x.Status == "Reopened"),
                Resolved = g.Count(x => x.Status == "Resolved" || x.Status == "Closed")
            })
            .ToDictionaryAsync(x => x.OfficerId);

        return officers.Select(o =>
        {
            counts.TryGetValue(o.Id, out var c);
            return new OfficerSummaryDto(o.Id, o.FullName, o.Email, o.Department, c?.Active ?? 0, c?.Resolved ?? 0);
        }).ToList();
    }

    private AuthResponse CreateAuthResponse(User user)
    {
        var jwtKey = config["Jwt:Key"] ?? throw new InvalidOperationException("JWT Key is not configured.");
        var issuer = config["Jwt:Issuer"] ?? "CivicPortal.API";
        var audience = config["Jwt:Audience"] ?? "CivicPortal.UI";
        var expiryMinutes = config.GetValue<int>("Jwt:ExpiryMinutes", 480);

        var expiresAt = DateTime.UtcNow.AddMinutes(expiryMinutes);
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.FullName),
            new(ClaimTypes.Email, user.Email),
            new(ClaimTypes.Role, user.Role),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        if (!string.IsNullOrWhiteSpace(user.Department))
        {
            claims.Add(new Claim("department", user.Department));
        }

        if (user.WardId.HasValue)
        {
            claims.Add(new Claim("wardId", user.WardId.Value.ToString()));
        }

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            expires: expiresAt,
            signingCredentials: credentials
        );

        return new AuthResponse(
            new JwtSecurityTokenHandler().WriteToken(token),
            expiresAt,
            MapProfile(user)
        );
    }

    private static UserProfileDto MapProfile(User user) => new(
        user.Id,
        user.FullName,
        user.Email,
        user.Phone,
        user.Role,
        user.Department,
        user.WardId,
        user.Ward is null ? null : $"{user.Ward.WardNumber} - {user.Ward.Name}"
    );
}
