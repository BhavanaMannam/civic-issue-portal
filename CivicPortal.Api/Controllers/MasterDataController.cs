using CivicPortal.Api.Data;
using CivicPortal.Api.DTOs;
using CivicPortal.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CivicPortal.Api.Controllers;

[ApiController]
[Route("api")]
public class MasterDataController(AppDbContext db) : ControllerBase
{
    [HttpGet("wards")]
    public async Task<IActionResult> GetWards() =>
        Ok(await db.Wards.Where(w => w.IsActive).OrderBy(w => w.WardNumber).ToListAsync());

    [Authorize(Roles = "Admin")]
    [HttpPost("wards")]
    public async Task<IActionResult> UpsertWard(WardUpsertRequest req)
    {
        if (req.Id.HasValue && req.Id.Value > 0)
        {
            var existing = await db.Wards.FindAsync(req.Id.Value);
            if (existing is null) return NotFound();
            existing.WardNumber = req.WardNumber.Trim();
            existing.Name = req.Name.Trim();
            existing.ZoneName = req.ZoneName.Trim();
        }
        else
        {
            db.Wards.Add(new Ward { WardNumber = req.WardNumber.Trim(), Name = req.Name.Trim(), ZoneName = req.ZoneName.Trim() });
        }
        await db.SaveChangesAsync();
        return Ok(await db.Wards.OrderBy(w => w.WardNumber).ToListAsync());
    }

    [HttpGet("categories")]
    public async Task<IActionResult> GetCategories() =>
        Ok(await db.IssueCategories.Where(c => c.IsActive).OrderBy(c => c.Name).ToListAsync());

    [Authorize(Roles = "Admin")]
    [HttpPost("categories")]
    public async Task<IActionResult> UpsertCategory(CategoryUpsertRequest req)
    {
        if (req.Id.HasValue && req.Id.Value > 0)
        {
            var existing = await db.IssueCategories.FindAsync(req.Id.Value);
            if (existing is null) return NotFound();
            existing.Name = req.Name.Trim();
            existing.DepartmentName = req.DepartmentName.Trim();
            existing.SlaHours = req.SlaHours;
            existing.IconClass = req.IconClass ?? existing.IconClass;
        }
        else
        {
            db.IssueCategories.Add(new IssueCategory
            {
                Name = req.Name.Trim(),
                DepartmentName = req.DepartmentName.Trim(),
                SlaHours = req.SlaHours,
                IconClass = req.IconClass ?? "bi-exclamation-circle"
            });
        }
        await db.SaveChangesAsync();
        return Ok(await db.IssueCategories.OrderBy(c => c.Name).ToListAsync());
    }
}
