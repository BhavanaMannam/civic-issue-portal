using System.Security.Claims;
using System.Text;
using CivicPortal.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CivicPortal.Api.Controllers;

[ApiController]
[Route("api")]
public class WorkflowAdminController(AppDbContext db) : ControllerBase
{
    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [Authorize(Roles = "FieldOfficer")]
    [HttpGet("officer/assigned")]
    public async Task<IActionResult> GetOfficerAssignedQueue()
    {
        var now = DateTime.UtcNow;
        var queue = await db.CivicIssues
            .Include(i => i.Ward)
            .Include(i => i.Category)
            .Include(i => i.Reporter)
            .Where(i => i.AssignedOfficerId == CurrentUserId && i.Status != "Closed" && i.Status != "Duplicate")
            .OrderBy(i => i.Status == "Resolved")
            .ThenBy(i => i.SlaDueAt)
            .Select(i => new
            {
                i.Id,
                i.TicketCode,
                i.Title,
                i.Description,
                i.AddressLandmark,
                i.Priority,
                i.Status,
                i.EvidencePhotoUrl,
                i.ResolutionPhotoUrl,
                i.SlaDueAt,
                i.CreatedAt,
                IsOverdue = now > i.SlaDueAt && i.Status != "Resolved",
                HoursRemaining = Math.Round((i.SlaDueAt - now).TotalHours, 1),
                WardName = $"{i.Ward.WardNumber} - {i.Ward.Name}",
                CategoryName = i.Category.Name,
                ReporterName = i.Reporter.FullName
            })
            .ToListAsync();

        return Ok(queue);
    }

    [Authorize]
    [HttpGet("notifications")]
    public async Task<IActionResult> GetNotifications()
    {
        var items = await db.Notifications
            .Where(n => n.UserId == CurrentUserId)
            .OrderByDescending(n => n.CreatedAt)
            .Take(20)
            .ToListAsync();
        return Ok(items);
    }

    [Authorize]
    [HttpPatch("notifications/{id:int}/read")]
    public async Task<IActionResult> MarkRead(int id)
    {
        var notif = await db.Notifications.FirstOrDefaultAsync(n => n.Id == id && n.UserId == CurrentUserId);
        if (notif is null) return NotFound();
        notif.IsRead = true;
        await db.SaveChangesAsync();
        return Ok();
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("admin/analytics")]
    public async Task<IActionResult> GetAnalytics()
    {
        var now = DateTime.UtcNow;
        var allIssues = await db.CivicIssues
            .Include(i => i.Ward)
            .Include(i => i.Category)
            .Where(i => i.Status != "Duplicate")
            .ToListAsync();

        var resolvedIssues = allIssues.Where(i => i.ResolvedAt.HasValue).ToList();
        var openIssues = allIssues.Where(i => i.Status != "Resolved" && i.Status != "Closed").ToList();
        var overdueCount = openIssues.Count(i => now > i.SlaDueAt);

        var avgResolutionHours = resolvedIssues.Count > 0
            ? Math.Round(resolvedIssues.Average(i => (i.ResolvedAt!.Value - i.CreatedAt).TotalHours), 1)
            : 0;

        var withinSlaResolved = resolvedIssues.Count(i => i.ResolvedAt!.Value <= i.SlaDueAt);
        var slaCompliancePct = resolvedIssues.Count > 0
            ? Math.Round((double)withinSlaResolved / resolvedIssues.Count * 100, 1)
            : 100.0;

        var byWard = allIssues
            .GroupBy(i => new { i.Ward.WardNumber, i.Ward.Name })
            .Select(g => new
            {
                Ward = $"{g.Key.WardNumber} - {g.Key.Name}",
                Total = g.Count(),
                Open = g.Count(x => x.Status != "Resolved" && x.Status != "Closed"),
                Resolved = g.Count(x => x.Status == "Resolved" || x.Status == "Closed"),
                Overdue = g.Count(x => x.Status != "Resolved" && x.Status != "Closed" && now > x.SlaDueAt)
            })
            .OrderBy(x => x.Ward)
            .ToList();

        var byCategory = allIssues
            .GroupBy(i => i.Category.Name)
            .Select(g => new
            {
                Category = g.Key,
                Total = g.Count(),
                Open = g.Count(x => x.Status != "Resolved" && x.Status != "Closed"),
                Resolved = g.Count(x => x.Status == "Resolved" || x.Status == "Closed")
            })
            .OrderByDescending(x => x.Total)
            .ToList();

        return Ok(new
        {
            summary = new
            {
                totalIssues = allIssues.Count,
                openIssues = openIssues.Count,
                resolvedIssues = resolvedIssues.Count,
                overdueIssues = overdueCount,
                avgResolutionHours,
                slaCompliancePct
            },
            byWard,
            byCategory
        });
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("admin/export")]
    public async Task<IActionResult> ExportCsv([FromQuery] string? status, [FromQuery] int? wardId)
    {
        var query = db.CivicIssues
            .Include(i => i.Ward)
            .Include(i => i.Category)
            .Include(i => i.Reporter)
            .Include(i => i.AssignedOfficer)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(i => i.Status == status);
        if (wardId.HasValue) query = query.Where(i => i.WardId == wardId.Value);

        var rows = await query.OrderByDescending(i => i.CreatedAt).ToListAsync();

        var sb = new StringBuilder();
        sb.AppendLine("TicketCode,Title,Category,Ward,Priority,Status,Upvotes,Reporter,AssignedOfficer,CreatedAtUtc,SlaDueAtUtc,ResolvedAtUtc");

        foreach (var r in rows)
        {
            static string Esc(string? s) => $""{(s ?? "").Replace(""", """")}"";
            sb.AppendLine(string.Join(",",
                Esc(r.TicketCode),
                Esc(r.Title),
                Esc(r.Category.Name),
                Esc($"{r.Ward.WardNumber} {r.Ward.Name}"),
                Esc(r.Priority),
                Esc(r.Status),
                r.UpvoteCount,
                Esc(r.Reporter.FullName),
                Esc(r.AssignedOfficer?.FullName ?? "Unassigned"),
                r.CreatedAt.ToString("yyyy-MM-dd HH:mm"),
                r.SlaDueAt.ToString("yyyy-MM-dd HH:mm"),
                r.ResolvedAt?.ToString("yyyy-MM-dd HH:mm") ?? ""
            ));
        }

        return File(Encoding.UTF8.GetBytes(sb.ToString()), "text/csv", $"civic-issues-{DateTime.UtcNow:yyyyMMdd}.csv");
    }
}
