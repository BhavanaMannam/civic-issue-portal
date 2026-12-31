using System.Net;
using CivicPortal.API.Data;
using CivicPortal.API.DTOs;
using CivicPortal.API.Middleware;
using CivicPortal.API.Models;
using CivicPortal.API.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CivicPortal.API.Services;

public class IssueWorkflowService(
    AppDbContext db,
    ISlaService slaService,
    INotificationService notificationService) : IIssueWorkflowService
{
    private static readonly Dictionary<string, string[]> StaffTransitions = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Submitted"] = ["Assigned", "InProgress", "Rejected"],
        ["Assigned"] = ["InProgress", "Resolved", "Rejected"],
        ["InProgress"] = ["Resolved", "Assigned", "Rejected"],
        ["Resolved"] = ["Closed", "Reopened"],
        ["Reopened"] = ["Assigned", "InProgress", "Resolved", "Rejected"],
        ["Closed"] = ["Reopened"],
        ["Rejected"] = ["Reopened"]
    };

    private static readonly Dictionary<string, string[]> OfficerTransitions = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Assigned"] = ["InProgress", "Resolved"],
        ["InProgress"] = ["Resolved"],
        ["Reopened"] = ["InProgress", "Resolved"]
    };

    private static readonly Dictionary<string, string[]> CitizenTransitions = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Resolved"] = ["Closed", "Reopened"],
        ["Closed"] = ["Reopened"]
    };

    public IReadOnlyList<string> GetAllowedTransitions(string currentStatus, string userRole)
    {
        var map = userRole switch
        {
            "Admin" => StaffTransitions,
            "FieldOfficer" => OfficerTransitions,
            "Citizen" => CitizenTransitions,
            _ => new Dictionary<string, string[]>()
        };

        return map.TryGetValue(currentStatus, out var next) ? next : [];
    }

    public async Task<string> GenerateTicketCodeAsync()
    {
        var year = DateTime.UtcNow.Year;
        var prefix = $"CIV-{year}-";

        var lastCode = await db.CivicIssues
            .AsNoTracking()
            .Where(i => i.TicketCode.StartsWith(prefix))
            .OrderByDescending(i => i.TicketCode)
            .Select(i => i.TicketCode)
            .FirstOrDefaultAsync();

        var nextSeq = 1;
        if (lastCode is not null && int.TryParse(lastCode[prefix.Length..], out var current))
        {
            nextSeq = current + 1;
        }

        return $"{prefix}{nextSeq:D4}";
    }

    public async Task<CivicIssue> AssignOfficerAsync(int issueId, AssignOfficerRequest request, int actingUserId)
    {
        var issue = await db.CivicIssues
            .Include(i => i.Category)
            .FirstOrDefaultAsync(i => i.Id == issueId)
            ?? throw new AppException("Issue not found.", (int)HttpStatusCode.NotFound);

        var officer = await db.Users
            .FirstOrDefaultAsync(u => u.Id == request.OfficerId && u.Role == "FieldOfficer" && u.IsActive)
            ?? throw new AppException("Target field officer not found or inactive.");

        var oldStatus = issue.Status;
        issue.AssignedOfficerId = officer.Id;

        if (!string.IsNullOrWhiteSpace(request.Priority))
        {
            var normalizedPriority = slaService.NormalizePriority(request.Priority);
            if (normalizedPriority != issue.Priority)
            {
                issue.Priority = normalizedPriority;
                issue.SlaDueAt = slaService.CalculateDueDate(issue.Category.SlaHours, issue.Priority, issue.CreatedAt);
            }
        }

        if (issue.Status is "Submitted" or "Reopened")
        {
            issue.Status = "Assigned";
        }

        issue.UpdatedAt = DateTime.UtcNow;

        db.IssueStatusHistory.Add(new IssueStatusHistory
        {
            IssueId = issue.Id,
            OldStatus = oldStatus,
            NewStatus = issue.Status,
            ChangedByUserId = actingUserId,
            Notes = string.IsNullOrWhiteSpace(request.Notes)
                ? $"Assigned to field officer {officer.FullName} ({officer.Department})."
                : request.Notes.Trim(),
            ChangedAt = DateTime.UtcNow
        });

        await db.SaveChangesAsync();

        await notificationService.CreateAsync(
            officer.Id,
            $"Assigned: {issue.TicketCode}",
            $"You have been assigned '{issue.Title}' (Priority: {issue.Priority}).",
            "Assignment",
            issue.Id
        );

        await notificationService.CreateAsync(
            issue.ReporterId,
            $"Officer Assigned: {issue.TicketCode}",
            $"Field officer {officer.FullName} has been assigned to investigate your report.",
            "StatusChange",
            issue.Id
        );

        return issue;
    }

    public async Task<CivicIssue> TransitionStatusAsync(
        int issueId,
        UpdateStatusRequest request,
        int actingUserId,
        string actingRole,
        string? resolutionPhotoUrl = null)
    {
        var issue = await db.CivicIssues
            .Include(i => i.Category)
            .FirstOrDefaultAsync(i => i.Id == issueId)
            ?? throw new AppException("Issue not found.", (int)HttpStatusCode.NotFound);

        if (actingRole == "Citizen" && issue.ReporterId != actingUserId)
        {
            throw new AppException("Only the original reporter can close or reopen this issue.", (int)HttpStatusCode.Forbidden);
        }

        if (actingRole == "FieldOfficer" && issue.AssignedOfficerId != actingUserId)
        {
            throw new AppException("You can only update issues assigned to you.", (int)HttpStatusCode.Forbidden);
        }

        var allowed = GetAllowedTransitions(issue.Status, actingRole);
        var targetStatus = allowed.FirstOrDefault(s => s.Equals(request.NewStatus.Trim(), StringComparison.OrdinalIgnoreCase));

        if (targetStatus is null)
        {
            throw new AppException(
                $"Invalid transition from '{issue.Status}' to '{request.NewStatus}' for role '{actingRole}'.",
                (int)HttpStatusCode.BadRequest);
        }

        var oldStatus = issue.Status;
        issue.Status = targetStatus;
        issue.UpdatedAt = DateTime.UtcNow;

        if (!string.IsNullOrWhiteSpace(resolutionPhotoUrl))
        {
            issue.ResolutionPhotoUrl = resolutionPhotoUrl;
        }

        if (targetStatus == "Resolved")
        {
            issue.ResolvedAt = DateTime.UtcNow;
            if (!string.IsNullOrWhiteSpace(request.Notes))
            {
                issue.ResolutionNotes = request.Notes.Trim();
            }
        }
        else if (targetStatus == "Reopened")
        {
            issue.ResolvedAt = null;
            issue.SlaDueAt = slaService.CalculateDueDate(issue.Category.SlaHours, issue.Priority, DateTime.UtcNow);
        }

        db.IssueStatusHistory.Add(new IssueStatusHistory
        {
            IssueId = issue.Id,
            OldStatus = oldStatus,
            NewStatus = targetStatus,
            ChangedByUserId = actingUserId,
            Notes = string.IsNullOrWhiteSpace(request.Notes)
                ? $"Status changed from {oldStatus} to {targetStatus}."
                : request.Notes.Trim(),
            ChangedAt = DateTime.UtcNow
        });

        await db.SaveChangesAsync();

        if (issue.ReporterId != actingUserId)
        {
            var title = targetStatus == "Resolved"
                ? $"Resolved: {issue.TicketCode}"
                : $"Update: {issue.TicketCode} ({targetStatus})";
            var msg = targetStatus == "Resolved"
                ? $"Your issue '{issue.Title}' has been marked Resolved. Please verify and submit your rating."
                : $"Status of '{issue.Title}' changed from {oldStatus} to {targetStatus}.";
            await notificationService.CreateAsync(issue.ReporterId, title, msg, targetStatus == "Resolved" ? "Resolution" : "StatusChange", issue.Id);
        }

        if (targetStatus == "Reopened")
        {
            if (issue.AssignedOfficerId.HasValue)
            {
                await notificationService.CreateAsync(
                    issue.AssignedOfficerId.Value,
                    $"Reopened: {issue.TicketCode}",
                    $"Citizen reopened '{issue.Title}'. Reason: {request.Notes ?? "Not specified"}.",
                    "StatusChange",
                    issue.Id
                );
            }
            await notificationService.NotifyAdminsAsync(
                $"Reopened: {issue.TicketCode}",
                $"Issue '{issue.Title}' was reopened and needs review.",
                "SlaAlert",
                issue.Id
            );
        }

        return issue;
    }

    public async Task<CivicIssue> LinkDuplicateAsync(int issueId, LinkDuplicateRequest request, int actingUserId)
    {
        if (issueId == request.ParentIssueId)
        {
            throw new AppException("An issue cannot be linked as a duplicate of itself.");
        }

        var issue = await db.CivicIssues.FirstOrDefaultAsync(i => i.Id == issueId)
            ?? throw new AppException("Issue not found.", (int)HttpStatusCode.NotFound);

        var parent = await db.CivicIssues.FirstOrDefaultAsync(i => i.Id == request.ParentIssueId)
            ?? throw new AppException("Parent issue not found.", (int)HttpStatusCode.NotFound);

        if (parent.ParentIssueId.HasValue)
        {
            throw new AppException($"Parent issue {parent.TicketCode} is itself a duplicate. Link to the root issue instead.");
        }

        var oldStatus = issue.Status;
        issue.ParentIssueId = parent.Id;
        issue.Status = "Rejected";
        issue.UpdatedAt = DateTime.UtcNow;

        db.IssueStatusHistory.Add(new IssueStatusHistory
        {
            IssueId = issue.Id,
            OldStatus = oldStatus,
            NewStatus = "Rejected",
            ChangedByUserId = actingUserId,
            Notes = string.IsNullOrWhiteSpace(request.Notes)
                ? $"Marked as duplicate of {parent.TicketCode}."
                : request.Notes.Trim(),
            ChangedAt = DateTime.UtcNow
        });

        await db.SaveChangesAsync();

        await notificationService.CreateAsync(
            issue.ReporterId,
            $"Duplicate Linked: {issue.TicketCode}",
            $"Your report was linked to existing issue {parent.TicketCode} so updates are tracked together.",
            "Info",
            parent.Id
        );

        return issue;
    }
}
