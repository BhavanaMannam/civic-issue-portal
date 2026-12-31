using System.Net;
using CivicPortal.API.Data;
using CivicPortal.API.DTOs;
using CivicPortal.API.Middleware;
using CivicPortal.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CivicPortal.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class WardsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<WardDto>>> GetAll([FromQuery] bool includeInactive = false)
    {
        var query = db.Wards.AsNoTracking();
        if (!includeInactive) query = query.Where(w => w.IsActive);

        var openCounts = await db.CivicIssues
            .AsNoTracking()
            .Where(i => i.ParentIssueId == null && i.Status != "Resolved" && i.Status != "Closed" && i.Status != "Rejected")
            .GroupBy(i => i.WardId)
            .Select(g => new { WardId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.WardId, x => x.Count);

        var wards = await query
            .OrderBy(w => w.WardNumber)
            .ToListAsync();

        var dtos = wards.Select(w => new WardDto(
            w.Id,
            w.WardNumber,
            w.Name,
            w.ZoneName,
            w.CenterLatitude,
            w.CenterLongitude,
            w.IsActive,
            openCounts.GetValueOrDefault(w.Id)
        )).ToList();

        return Ok(dtos);
    }

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<ActionResult<WardDto>> Create([FromBody] CreateWardRequest request)
    {
        var number = request.WardNumber.Trim().ToUpperInvariant();
        if (await db.Wards.AnyAsync(w => w.WardNumber == number))
        {
            throw new AppException($"Ward number '{number}' already exists.", (int)HttpStatusCode.Conflict);
        }

        var ward = new Ward
        {
            WardNumber = number,
            Name = request.Name.Trim(),
            ZoneName = request.ZoneName.Trim(),
            CenterLatitude = request.CenterLatitude,
            CenterLongitude = request.CenterLongitude,
            IsActive = true
        };

        db.Wards.Add(ward);
        await db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetAll), new { id = ward.Id },
            new WardDto(ward.Id, ward.WardNumber, ward.Name, ward.ZoneName, ward.CenterLatitude, ward.CenterLongitude, ward.IsActive, 0));
    }

    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> ToggleActive(int id)
    {
        var ward = await db.Wards.FindAsync(id)
            ?? throw new AppException("Ward not found.", (int)HttpStatusCode.NotFound);

        ward.IsActive = !ward.IsActive;
        await db.SaveChangesAsync();
        return Ok(new { ward.Id, ward.IsActive });
    }
}
