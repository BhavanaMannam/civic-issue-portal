using CivicPortal.Api.Data;
using CivicPortal.Api.DTOs;
using CivicPortal.Api.Models;
using CivicPortal.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CivicPortal.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController(AppDbContext db, JwtTokenService jwtService) : ControllerBase
{
    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest req)
    {
        var email = req.Email.Trim().ToLower();
        if (await db.Users.AnyAsync(u => u.Email == email))
            return Conflict(new { message = "Email is already registered." });

        var user = new User
        {
            FullName = req.FullName.Trim(),
            Email = email,
            Phone = req.Phone.Trim(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            Role = "Citizen",
            WardId = req.WardId
        };

        db.Users.Add(user);
        await db.SaveChangesAsync();

        return Ok(new AuthResponse(jwtService.GenerateToken(user), user.Id, user.FullName, user.Email, user.Role, user.WardId));
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest req)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == req.Email.Trim().ToLower());
        if (user is null || !BCrypt.Net.BCrypt.Verify(req.Password, user.PasswordHash))
            return Unauthorized(new { message = "Invalid email or password." });

        return Ok(new AuthResponse(jwtService.GenerateToken(user), user.Id, user.FullName, user.Email, user.Role, user.WardId));
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("officers")]
    public async Task<IActionResult> GetOfficers() =>
        Ok(await db.Users
            .Where(u => u.Role == "FieldOfficer")
            .Select(u => new { u.Id, u.FullName, u.Email, u.Department })
            .ToListAsync());
}
