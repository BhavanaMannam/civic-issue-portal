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
public class CategoriesController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<IssueCategoryDto>>> GetAll([FromQuery] bool includeInactive = false)
    {
        var query = db.IssueCategories.AsNoTracking();
        if (!includeInactive) query = query.Where(c => c.IsActive);

        var openCounts = await db.CivicIssues
            .AsNoTracking()
            .Where(i => i.ParentIssueId == null && i.Status != "Resolved" && i.Status != "Closed" && i.Status != "Rejected")
            .GroupBy(i => i.CategoryId)
            .Select(g => new { CategoryId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.CategoryId, x => x.Count);

        var categories = await query
            .OrderBy(c => c.Name)
            .ToListAsync();

        var dtos = categories.Select(c => new IssueCategoryDto(
            c.Id,
            c.Name,
            c.DepartmentName,
            c.Description,
            c.SlaHours,
            c.IconClass,
            c.ColorHex,
            c.IsActive,
            openCounts.GetValueOrDefault(c.Id)
        )).ToList();

        return Ok(dtos);
    }

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<ActionResult<IssueCategoryDto>> Create([FromBody] CreateCategoryRequest request)
    {
        var name = request.Name.Trim();
        if (await db.IssueCategories.AnyAsync(c => c.Name == name))
        {
            throw new AppException($"Category '{name}' already exists.", (int)HttpStatusCode.Conflict);
        }

        var category = new IssueCategory
        {
            Name = name,
            DepartmentName = request.DepartmentName.Trim(),
            Description = request.Description?.Trim(),
            SlaHours = request.SlaHours,
            IconClass = string.IsNullOrWhiteSpace(request.IconClass) ? "bi-exclamation-circle" : request.IconClass.Trim(),
            ColorHex = string.IsNullOrWhiteSpace(request.ColorHex) ? "#0d6efd" : request.ColorHex.Trim(),
            IsActive = true
        };

        db.IssueCategories.Add(category);
        await db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetAll), new { id = category.Id },
            new IssueCategoryDto(category.Id, category.Name, category.DepartmentName, category.Description, category.SlaHours, category.IconClass, category.ColorHex, category.IsActive, 0));
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<IssueCategoryDto>> Update(int id, [FromBody] UpdateCategoryRequest request)
    {
        var category = await db.IssueCategories.FindAsync(id)
            ?? throw new AppException("Category not found.", (int)HttpStatusCode.NotFound);

        var name = request.Name.Trim();
        if (await db.IssueCategories.AnyAsync(c => c.Name == name && c.Id != id))
        {
            throw new AppException($"Category '{name}' already exists.", (int)HttpStatusCode.Conflict);
        }

        category.Name = name;
        category.DepartmentName = request.DepartmentName.Trim();
        category.Description = request.Description?.Trim();
        category.SlaHours = request.SlaHours;
        category.IconClass = request.IconClass.Trim();
        category.ColorHex = request.ColorHex.Trim();
        category.IsActive = request.IsActive;

        await db.SaveChangesAsync();

        var openCount = await db.CivicIssues.CountAsync(i =>
            i.CategoryId == id && i.ParentIssueId == null && i.Status != "Resolved" && i.Status != "Closed" && i.Status != "Rejected");

        return Ok(new IssueCategoryDto(category.Id, category.Name, category.DepartmentName, category.Description, category.SlaHours, category.IconClass, category.ColorHex, category.IsActive, openCount));
    }
}
