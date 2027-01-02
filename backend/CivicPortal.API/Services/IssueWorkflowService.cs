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
    public const int ReopenWindowDays = 7;

    private static readonly Dictionary<string, string[]> AdminTransitions = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Submitted"] = ["Triaged", "Assigned", "InProgress", "Duplicate", "Rejected"],
        ["Triaged"] = ["Assigned", "InProgress", "Duplicate", "Rejected"],
        ["Assigned"] = ["InProgress", "Resolved", "Duplicate", "Rejected"],
        ["InProgress"] = ["Resolved", "Assigned", "Rejected"],
        ["Resolved"] = ["Closed", "Reopened"],
        ["Reopened"] = ["Assigned", "InProgress", "Resolved", "Rejected"],
        ["Closed"] = ["Reopened"],
        ["Rejected"] = ["Reopened"],
        ["Duplicate"] = ["Reopened"]
    };

    private static readonly Dictionary<string, string[]> OfficerTransitions = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Assigned"] = ["InProgress", "Resolved"],
        ["InProgress"] = ["Resolved"],
        ["Reopened"] = ["InProgress", "Resolved"]
    };

    private static readonly Dictionary<string, string[]> CitizenTransitions = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Resolved"] = ["Closed", "Reopened"]
    };

    public IReadOnlyList<string> GetAllowedTransitions(string currentStatus, string userRole)
    {
        var map = userRole switch
        {
            "Admin" => AdminTransitions,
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
        CivicIssue? updatedIssue = null;
        User? officer = null;

        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync();

            var issue = await db.CivicIssues
                .Include(i => i.Category)
                .FirstOrDefaultAsync(i => i.Id == issueId)
                ?? throw new AppException("Issue not found.", (int)HttpStatusCode.NotFound);

            officer = await db.Users
                .FirstOrDefaultAsync(u => u.Id == request.OfficerId && u.Role == "FieldOfficer" && u.IsActive)
                ?? throw new AppException("Target field officer not found or inactive.");

            var oldStatus = issue.Status;
            issue.AssignedOfficerId = officer.Id;

            if (!string.IsNullOrWhiteSpace(request.Priority))
            {
                issue.Priority = slaService.NormalizePriority(request.Priority);
            }

            if (issue.Status is "Submitted" or "Triaged" or "Reopened")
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
                    ? $"Triaged ({issue.Priority}) and assigned to field officer {officer.FullName} ({officer.Department})."
                    : request.Notes.Trim(),
                ChangedAt = DateTime.UtcNow
            });

            await db.SaveChangesAsync();
            await tx.CommitAsync();
            updatedIssue = issue;
        });

        await notificationService.CreateAsync(
            officer!.Id,
            $"Assigned: {updatedIssue!.TicketCode}",
            $"You have been assigned '{updatedIssue.Title}' (Priority: {updatedIssue.Priority}).",
            "Assignment",
            updatedIssue.Id
        );

        await notificationService.CreateAsync(
            updatedIssue.ReporterId,
            $"Officer Assigned: {updatedIssue.TicketCode}",
            $"Field officer {officer.FullName} has been assigned to investigate your report.",
            "StatusChange",
            updatedIssue.Id
        );

        return updatedIssue;
    }

    public async Task<CivicIssue> TransitionStatusAsync(
        int issueId,
        UpdateStatusRequest request,
        int actingUserId,
        string actingRole,
        string? resolutionPhotoUrl = null)
    {
        CivicIssue? updatedIssue = null;
        string oldStatus = "";
        string targetStatus = "";

        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync();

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
            var resolvedTarget = allowed.FirstOrDefault(s => s.Equals(request.NewStatus.Trim(), StringComparison.OrdinalIgnoreCase))
                ?? throw new AppException(
                    $"Invalid transition from '{issue.Status}' to '{request.NewStatus}' for role '{actingRole}'.",
                    (int)HttpStatusCode.BadRequest);

            // Business rule: Transitioning to Resolved requires a non-empty note
            if (resolvedTarget == "Resolved" && string.IsNullOrWhiteSpace(request.Notes))
            {
                throw new AppException("A closing/resolution note is required when marking an issue as Resolved.");
            }

            // FR-17: Citizen can reopen a Resolved issue only within 7 days with a mandatory reason note
            if (resolvedTarget == "Reopened" && actingRole == "Citizen")
            {
                if (string.IsNullOrWhiteSpace(request.Notes))
                {
                    throw new AppException("A reason note is required to reopen a resolved issue.");
                }

                if (issue.ResolvedAt.HasValue && (DateTime.UtcNow - issue.ResolvedAt.Value).TotalDays > ReopenWindowDays)
                {
                    throw new AppException($"Resolved issues can only be reopened within {ReopenWindowDays} days of resolution.");
                }
            }

            oldStatus = issue.Status;
            targetStatus = resolvedTarget;
            issue.Status = targetStatus;
            issue.UpdatedAt = DateTime.UtcNow;

            if (!string.IsNullOrWhiteSpace(resolutionPhotoUrl))
            {
                issue.ResolutionPhotoUrl = resolutionPhotoUrl;
            }

            if (targetStatus == "Resolved")
            {
                issue.ResolvedAt = DateTime.UtcNow;
                issue.ResolutionNotes = request.Notes!.Trim();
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
            await tx.CommitAsync();
            updatedIssue = issue;
        });

        if (updatedIssue!.ReporterId != actingUserId)
        {
            var title = targetStatus == "Resolved"
                ? $"Resolved: {updatedIssue.TicketCode}"
                : $"Update: {updatedIssue.TicketCode} ({targetStatus})";
            var msg = targetStatus == "Resolved"
                ? $"Your issue '{updatedIssue.Title}' has been marked Resolved. Please verify, rate it, or reopen within 7 days if unresolved."
                : $"Status of '{updatedIssue.Title}' changed from {oldStatus} to {targetStatus}.";
            await notificationService.CreateAsync(
                updatedIssue.ReporterId,
                title,
                msg,
                targetStatus == "Resolved" ? "Resolution" : "StatusChange",
                updatedIssue.Id);
        }

        if (targetStatus == "Reopened")
        {
            if (updatedIssue.AssignedOfficerId.HasValue)
            {
                await notificationService.CreateAsync(
                    updatedIssue.AssignedOfficerId.Value,
                    $"Reopened: {updatedIssue.TicketCode}",
                    $"Citizen reopened '{updatedIssue.Title}'. Reason: {request.Notes}.",
                    "StatusChange",
                    updatedIssue.Id
                );
            }
            await notificationService.NotifyAdminsAsync(
                $"Reopened: {updatedIssue.TicketCode}",
                $"Issue '{updatedIssue.Title}' was reopened and needs review.",
                "SlaAlert",
                updatedIssue.Id
            );
        }

        return updatedIssue;
    }

    public async Task<CivicIssue> LinkDuplicateAsync(int issueId, LinkDuplicateRequest request, int actingUserId)
    {
        if (issueId == request.ParentIssueId)
        {
            throw new AppException("An issue cannot be linked as a duplicate of itself.");
        }

        CivicIssue? updatedIssue = null;
        CivicIssue? parentIssue = null;

        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync();

            var issue = await db.CivicIssues.FirstOrDefaultAsync(i => i.Id == issueId)
                ?? throw new AppException("Issue not found.", (int)HttpStatusCode.NotFound);

            parentIssue = await db.CivicIssues.FirstOrDefaultAsync(i => i.Id == request.ParentIssueId)
                ?? throw new AppException("Parent issue not found.", (int)HttpStatusCode.NotFound);

            if (parentIssue.ParentIssueId.HasValue)
            {
                throw new AppException($"Parent issue {parentIssue.TicketCode} is itself a duplicate. Link to the root issue instead.");
            }

            var oldStatus = issue.Status;
            issue.ParentIssueId = parentIssue.Id;
            issue.Status = "Duplicate";
            issue.UpdatedAt = DateTime.UtcNow;

            db.IssueStatusHistory.Add(new IssueStatusHistory
            {
                IssueId = issue.Id,
                OldStatus = oldStatus,
                NewStatus = "Duplicate",
                ChangedByUserId = actingUserId,
                Notes = string.IsNullOrWhiteSpace(request.Notes)
                    ? $"Marked as duplicate of {parentIssue.TicketCode}."
                    : request.Notes.Trim(),
                ChangedAt = DateTime.UtcNow
            });

            await db.SaveChangesAsync();
            await tx.CommitAsync();
            updatedIssue = issue;
        });

        await notificationService.CreateAsync(
            updatedIssue!.ReporterId,
            $"Duplicate Linked: {updatedIssue.TicketCode}",
            $"Your report was linked to master ticket {parentIssue!.TicketCode} so updates are tracked together.",
            "Info",
            parentIssue.Id
        );

        return updatedIssue;
    }
}
