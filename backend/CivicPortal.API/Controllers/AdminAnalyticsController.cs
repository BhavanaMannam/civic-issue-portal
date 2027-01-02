using CivicPortal.API.Data;
using CivicPortal.API.DTOs;
using CivicPortal.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CivicPortal.API.Controllers;

[ApiController]
[Route("api/admin/analytics")]
[Authorize(Roles = "Admin")]
public class AdminAnalyticsController(
    AppDbContext db,
    ISlaService slaService,
    ICsvExportService csvExportService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<AdminAnalyticsDto>> GetAnalytics()
    {
        var now = DateTime.UtcNow;

        var issues = await db.CivicIssues
            .AsNoTracking()
            .Include(i => i.Ward)
            .Include(i => i.Category)
            .Include(i => i.AssignedOfficer)
            .Include(i => i.FeedbackRating)
            .Where(i => i.ParentIssueId == null)
            .ToListAsync();

        var officers = await db.Users
            .AsNoTracking()
            .Where(u => u.Role == "FieldOfficer" && u.IsActive)
            .OrderBy(u => u.FullName)
            .ToListAsync();

        var evals = issues.ToDictionary(i => i.Id, i => slaService.Evaluate(i, now));

        var total = issues.Count;
        var open = issues.Count(i => i.Status is "Submitted" or "Assigned" or "InProgress" or "Reopened");
        var inProgress = issues.Count(i => i.Status == "InProgress");
        var resolved = issues.Count(i => i.Status == "Resolved");
        var closed = issues.Count(i => i.Status == "Closed");
        var unassigned = issues.Count(i => i.AssignedOfficerId == null && i.Status is "Submitted" or "Triaged" or "Reopened");
        var overdue = issues.Count(i => evals[i.Id].Status == "Overdue");
        var atRisk = issues.Count(i => evals[i.Id].Status == "AtRisk");

        var evaluatedForCompliance = issues.Where(i => i.Status is not ("Rejected" or "Duplicate")).ToList();
        var compliant = evaluatedForCompliance.Count(i => evals[i.Id].Status is "Met" or "OnTrack" or "AtRisk");
        var compliancePct = evaluatedForCompliance.Count == 0
            ? 100.0
            : Math.Round((double)compliant / evaluatedForCompliance.Count * 100.0, 1);

        var resolvedWithTimes = issues.Where(i => i.ResolvedAt.HasValue).ToList();
        var avgResHours = resolvedWithTimes.Count == 0
            ? 0.0
            : Math.Round(resolvedWithTimes.Average(i => Math.Max(0, (i.ResolvedAt!.Value - i.CreatedAt).TotalHours)), 1);

        var ratings = issues.Where(i => i.FeedbackRating is not null).Select(i => i.FeedbackRating!.Stars).ToList();
        var avgRating = ratings.Count == 0 ? 0.0 : Math.Round(ratings.Average(), 2);

        var statusOrder = new[] { "Submitted", "Triaged", "Assigned", "InProgress", "Resolved", "Closed", "Reopened", "Duplicate", "Rejected" };
        var byStatus = statusOrder
            .Select(s => new BreakdownItemDto(
                s,
                issues.Count(i => i.Status == s),
                issues.Count(i => i.Status == s && evals[i.Id].IsOverdue),
                s is "Resolved" or "Closed" ? issues.Count(i => i.Status == s) : 0,
                StatusColor(s)
            ))
            .Where(b => b.Count > 0)
            .ToList();

        var byCategory = issues
            .GroupBy(i => new { i.Category.Name, i.Category.ColorHex })
            .OrderByDescending(g => g.Count())
            .Select(g => new BreakdownItemDto(
                g.Key.Name,
                g.Count(),
                g.Count(i => evals[i.Id].IsOverdue),
                g.Count(i => i.Status is "Resolved" or "Closed"),
                g.Key.ColorHex
            )).ToList();

        var byWard = issues
            .GroupBy(i => $"{i.Ward.WardNumber} - {i.Ward.Name}")
            .OrderByDescending(g => g.Count())
            .Select(g => new BreakdownItemDto(
                g.Key,
                g.Count(),
                g.Count(i => evals[i.Id].IsOverdue),
                g.Count(i => i.Status is "Resolved" or "Closed")
            )).ToList();

        var priorityOrder = new[] { "Critical", "High", "Medium", "Low" };
        var byPriority = priorityOrder
            .Select(p => new BreakdownItemDto(
                p,
                issues.Count(i => i.Priority == p),
                issues.Count(i => i.Priority == p && evals[i.Id].IsOverdue),
                issues.Count(i => i.Priority == p && i.Status is "Resolved" or "Closed"),
                PriorityColor(p)
            )).ToList();

        var officerPerf = officers.Select(o =>
        {
            var assigned = issues.Where(i => i.AssignedOfficerId == o.Id).ToList();
            var oResolved = assigned.Where(i => i.Status is "Resolved" or "Closed").ToList();
            var oRatings = assigned.Where(i => i.FeedbackRating is not null).Select(i => i.FeedbackRating!.Stars).ToList();
            var oAvgHours = oResolved.Where(i => i.ResolvedAt.HasValue).Select(i => (i.ResolvedAt!.Value - i.CreatedAt).TotalHours).ToList();

            return new OfficerPerformanceDto(
                o.Id,
                o.FullName,
                o.Department ?? "General",
                assigned.Count(i => i.Status is "Assigned" or "InProgress" or "Reopened"),
                oResolved.Count,
                assigned.Count(i => evals[i.Id].Status == "Overdue"),
                oAvgHours.Count == 0 ? 0.0 : Math.Round(oAvgHours.Average(), 1),
                oRatings.Count == 0 ? 0.0 : Math.Round(oRatings.Average(), 1)
            );
        }).ToList();

        var today = now.Date;
        var trend = Enumerable.Range(-13, 14)
            .Select(offset => today.AddDays(offset))
            .Select(day => new DailyTrendDto(
                day.ToString("MMM dd"),
                issues.Count(i => i.CreatedAt.Date == day),
                issues.Count(i => i.ResolvedAt.HasValue && i.ResolvedAt.Value.Date == day)
            )).ToList();

        return Ok(new AdminAnalyticsDto(
            total, open, inProgress, resolved, closed, overdue, atRisk, unassigned,
            compliancePct, avgResHours, avgRating, ratings.Count,
            byStatus, byCategory, byWard, byPriority, officerPerf, trend
        ));
    }

    [HttpGet("export-csv")]
    [HttpGet("/api/admin/export")]
    public async Task<IActionResult> ExportCsv(
        [FromQuery] int? wardId = null,
        [FromQuery] int? categoryId = null,
        [FromQuery] string? status = null)
    {
        var query = db.CivicIssues
            .AsNoTracking()
            .Include(i => i.Ward)
            .Include(i => i.Category)
            .Include(i => i.Reporter)
            .Include(i => i.AssignedOfficer)
            .Include(i => i.FeedbackRating)
            .AsQueryable();

        if (wardId.HasValue) query = query.Where(i => i.WardId == wardId.Value);
        if (categoryId.HasValue) query = query.Where(i => i.CategoryId == categoryId.Value);
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(i => i.Status == status);

        var list = await query.OrderByDescending(i => i.CreatedAt).ToListAsync();
        var bytes = csvExportService.ExportIssuesCsv(list);
        var fileName = $"civic-issues-{DateTime.UtcNow:yyyyMMdd-HHmm}.csv";

        return File(bytes, "text/csv; charset=utf-8", fileName);
    }

    private static string StatusColor(string status) => status switch
    {
        "Submitted" => "#64748b",
        "Triaged" => "#8b5cf6",
        "Assigned" => "#0284c7",
        "InProgress" => "#d97706",
        "Resolved" => "#16a34a",
        "Closed" => "#0f766e",
        "Reopened" => "#e11d48",
        "Duplicate" => "#94a3b8",
        "Rejected" => "#475569",
        _ => "#64748b"
    };

    private static string PriorityColor(string priority) => priority switch
    {
        "Critical" => "#dc2626",
        "High" => "#ea580c",
        "Medium" => "#ca8a04",
        "Low" => "#2563eb",
        _ => "#64748b"
    };
}
