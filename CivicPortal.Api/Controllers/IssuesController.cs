using System.Security.Claims;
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
public class IssuesController(AppDbContext db, FileStorageService fileStorage) : ControllerBase
{
    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    private string CurrentUserRole => User.FindFirstValue(ClaimTypes.Role) ?? "Citizen";

    [HttpGet]
    public async Task<IActionResult> GetIssues(
        [FromQuery] string? status,
        [FromQuery] int? categoryId,
        [FromQuery] int? wardId,
        [FromQuery] string? priority,
        [FromQuery] string? search,
        [FromQuery] bool? mine,
        [FromQuery] string sortBy = "newest",
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12)
    {
        var query = db.CivicIssues
            .Include(i => i.Ward)
            .Include(i => i.Category)
            .Include(i => i.Reporter)
            .Include(i => i.AssignedOfficer)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(i => i.Status == status);

        if (categoryId.HasValue)
            query = query.Where(i => i.CategoryId == categoryId.Value);

        if (wardId.HasValue)
            query = query.Where(i => i.WardId == wardId.Value);

        if (!string.IsNullOrWhiteSpace(priority))
            query = query.Where(i => i.Priority == priority);

        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(i => i.Title.Contains(search) || i.TicketCode.Contains(search) || i.AddressLandmark.Contains(search));

        if (mine == true && User.Identity?.IsAuthenticated == true)
            query = query.Where(i => i.ReporterId == CurrentUserId);

        query = sortBy switch
        {
            "upvotes" => query.OrderByDescending(i => i.UpvoteCount).ThenByDescending(i => i.CreatedAt),
            "sla" => query.OrderBy(i => i.SlaDueAt),
            _ => query.OrderByDescending(i => i.CreatedAt)
        };

        var total = await query.CountAsync();
        var now = DateTime.UtcNow;

        var items = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(i => new
            {
                i.Id,
                i.TicketCode,
                i.Title,
                i.Description,
                i.AddressLandmark,
                i.Latitude,
                i.Longitude,
                i.Priority,
                i.Status,
                i.UpvoteCount,
                i.EvidencePhotoUrl,
                i.ResolutionPhotoUrl,
                i.SlaDueAt,
                i.CreatedAt,
                i.ResolvedAt,
                IsOverdue = now > i.SlaDueAt && i.Status != "Resolved" && i.Status != "Closed" && i.Status != "Duplicate",
                Ward = new { i.Ward.Id, i.Ward.WardNumber, i.Ward.Name },
                Category = new { i.Category.Id, i.Category.Name, i.Category.DepartmentName, i.Category.SlaHours },
                ReporterName = i.Reporter.FullName,
                AssignedOfficerName = i.AssignedOfficer != null ? i.AssignedOfficer.FullName : null
            })
            .ToListAsync();

        return Ok(new { total, page, pageSize, items });
    }

    [HttpGet("map")]
    public async Task<IActionResult> GetMapMarkers()
    {
        var now = DateTime.UtcNow;
        var markers = await db.CivicIssues
            .Include(i => i.Category)
            .Include(i => i.Ward)
            .Where(i => i.Latitude != null && i.Longitude != null && i.Status != "Duplicate")
            .Select(i => new
            {
                i.Id,
                i.TicketCode,
                i.Title,
                i.Priority,
                i.Status,
                i.Latitude,
                i.Longitude,
                i.UpvoteCount,
                CategoryName = i.Category.Name,
                WardName = i.Ward.Name,
                IsOverdue = now > i.SlaDueAt && i.Status != "Resolved" && i.Status != "Closed"
            })
            .ToListAsync();

        return Ok(markers);
    }

    [Authorize]
    [HttpGet("duplicates")]
    public async Task<IActionResult> CheckDuplicates([FromQuery] int wardId, [FromQuery] int categoryId)
    {
        var openStatuses = new[] { "Submitted", "Triaged", "Assigned", "InProgress", "Reopened" };
        var matches = await db.CivicIssues
            .Where(i => i.WardId == wardId && i.CategoryId == categoryId && openStatuses.Contains(i.Status))
            .OrderByDescending(i => i.UpvoteCount)
            .Take(5)
            .Select(i => new
            {
                i.Id,
                i.TicketCode,
                i.Title,
                i.AddressLandmark,
                i.Status,
                i.UpvoteCount,
                i.CreatedAt
            })
            .ToListAsync();

        return Ok(matches);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var now = DateTime.UtcNow;
        var issue = await db.CivicIssues
            .Include(i => i.Ward)
            .Include(i => i.Category)
            .Include(i => i.Reporter)
            .Include(i => i.AssignedOfficer)
            .Include(i => i.StatusHistory).ThenInclude(h => h.ChangedByUser)
            .Include(i => i.Comments).ThenInclude(c => c.User)
            .Include(i => i.FeedbackRating)
            .FirstOrDefaultAsync(i => i.Id == id);

        if (issue is null) return NotFound();

        var userVoted = false;
        if (User.Identity?.IsAuthenticated == true)
            userVoted = await db.IssueVotes.AnyAsync(v => v.IssueId == id && v.UserId == CurrentUserId);

        return Ok(new
        {
            issue.Id,
            issue.TicketCode,
            issue.Title,
            issue.Description,
            issue.AddressLandmark,
            issue.Latitude,
            issue.Longitude,
            issue.Priority,
            issue.Status,
            issue.UpvoteCount,
            UserHasVoted = userVoted,
            issue.EvidencePhotoUrl,
            issue.ResolutionPhotoUrl,
            issue.SlaDueAt,
            issue.CreatedAt,
            issue.ResolvedAt,
            issue.ParentIssueId,
            IsOverdue = now > issue.SlaDueAt && issue.Status != "Resolved" && issue.Status != "Closed" && issue.Status != "Duplicate",
            CanReopen = issue.Status == "Resolved" && issue.ResolvedAt.HasValue && (now - issue.ResolvedAt.Value).TotalDays <= 7,
            Ward = new { issue.Ward.Id, issue.Ward.WardNumber, issue.Ward.Name, issue.Ward.ZoneName },
            Category = new { issue.Category.Id, issue.Category.Name, issue.Category.DepartmentName, issue.Category.SlaHours },
            Reporter = new { issue.Reporter.Id, issue.Reporter.FullName },
            AssignedOfficer = issue.AssignedOfficer is null ? null : new { issue.AssignedOfficer.Id, issue.AssignedOfficer.FullName, issue.AssignedOfficer.Department },
            Timeline = issue.StatusHistory.OrderBy(h => h.ChangedAt).Select(h => new
            {
                h.Id,
                h.OldStatus,
                h.NewStatus,
                h.Notes,
                h.ChangedAt,
                ChangedBy = h.ChangedByUser.FullName,
                ChangedByRole = h.ChangedByUser.Role
            }),
            Comments = issue.Comments.OrderBy(c => c.CreatedAt).Select(c => new
            {
                c.Id,
                c.CommentText,
                c.IsOfficialNote,
                c.CreatedAt,
                AuthorName = c.User.FullName,
                AuthorRole = c.User.Role
            }),
            Feedback = issue.FeedbackRating is null ? null : new
            {
                issue.FeedbackRating.Rating,
                issue.FeedbackRating.FeedbackText,
                issue.FeedbackRating.CreatedAt
            }
        });
    }

    [Authorize(Roles = "Citizen")]
    [HttpPost]
    public async Task<IActionResult> CreateIssue([FromForm] CreateIssueFormRequest req)
    {
        var category = await db.IssueCategories.FindAsync(req.CategoryId);
        if (category is null) return BadRequest(new { message = "Invalid category." });

        string? photoUrl;
        try
        {
            photoUrl = await fileStorage.SaveImageAsync(req.EvidencePhoto);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }

        await using var tx = await db.Database.BeginTransactionAsync();

        var nextNumber = (await db.CivicIssues.MaxAsync(i => (int?)i.Id) ?? 0) + 1;
        var now = DateTime.UtcNow;

        var issue = new CivicIssue
        {
            TicketCode = $"CIV-{now.Year}-{nextNumber:D4}",
            ReporterId = CurrentUserId,
            WardId = req.WardId,
            CategoryId = req.CategoryId,
            Title = req.Title.Trim(),
            Description = req.Description.Trim(),
            AddressLandmark = req.AddressLandmark.Trim(),
            Latitude = req.Latitude,
            Longitude = req.Longitude,
            Priority = "Medium",
            Status = "Submitted",
            EvidencePhotoUrl = photoUrl,
            SlaDueAt = now.AddHours(category.SlaHours),
            CreatedAt = now
        };

        db.CivicIssues.Add(issue);
        await db.SaveChangesAsync();

        db.IssueStatusHistory.Add(new IssueStatusHistory
        {
            IssueId = issue.Id,
            OldStatus = null,
            NewStatus = "Submitted",
            ChangedByUserId = CurrentUserId,
            Notes = "Issue submitted by citizen.",
            ChangedAt = now
        });

        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return CreatedAtAction(nameof(GetById), new { id = issue.Id }, new { issue.Id, issue.TicketCode, issue.SlaDueAt });
    }

    [Authorize]
    [HttpPost("{id:int}/vote")]
    public async Task<IActionResult> ToggleVote(int id)
    {
        var issue = await db.CivicIssues.FindAsync(id);
        if (issue is null) return NotFound();

        await using var tx = await db.Database.BeginTransactionAsync();

        var existing = await db.IssueVotes.FindAsync(id, CurrentUserId);
        bool voted;
        if (existing is not null)
        {
            db.IssueVotes.Remove(existing);
            issue.UpvoteCount = Math.Max(0, issue.UpvoteCount - 1);
            voted = false;
        }
        else
        {
            db.IssueVotes.Add(new IssueVote { IssueId = id, UserId = CurrentUserId });
            issue.UpvoteCount += 1;
            voted = true;
        }

        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return Ok(new { voted, upvoteCount = issue.UpvoteCount });
    }

    [Authorize]
    [HttpPost("{id:int}/comments")]
    public async Task<IActionResult> AddComment(int id, CommentRequest req)
    {
        var issue = await db.CivicIssues.FindAsync(id);
        if (issue is null) return NotFound();

        var isOfficial = CurrentUserRole is "Admin" or "FieldOfficer";
        var comment = new IssueComment
        {
            IssueId = id,
            UserId = CurrentUserId,
            CommentText = req.CommentText.Trim(),
            IsOfficialNote = isOfficial
        };

        db.IssueComments.Add(comment);

        if (isOfficial && issue.ReporterId != CurrentUserId)
        {
            db.Notifications.Add(new Notification
            {
                UserId = issue.ReporterId,
                IssueId = id,
                Message = $"Official update posted on {issue.TicketCode}: "{req.CommentText.Trim()}""
            });
        }

        await db.SaveChangesAsync();
        return Ok(new { message = "Comment posted." });
    }

    [Authorize(Roles = "Admin")]
    [HttpPatch("{id:int}/assign")]
    public async Task<IActionResult> AssignIssue(int id, AssignIssueRequest req)
    {
        var issue = await db.CivicIssues.FindAsync(id);
        if (issue is null) return NotFound();

        var officer = await db.Users.FirstOrDefaultAsync(u => u.Id == req.AssignedOfficerId && u.Role == "FieldOfficer");
        if (officer is null) return BadRequest(new { message = "Selected user is not a Field Officer." });

        await using var tx = await db.Database.BeginTransactionAsync();

        var oldStatus = issue.Status;
        issue.Priority = req.Priority;
        issue.AssignedOfficerId = officer.Id;
        issue.Status = "Assigned";

        var note = string.IsNullOrWhiteSpace(req.Notes)
            ? $"Triaged as {req.Priority} priority and assigned to {officer.FullName}."
            : req.Notes.Trim();

        db.IssueStatusHistory.Add(new IssueStatusHistory
        {
            IssueId = id,
            OldStatus = oldStatus,
            NewStatus = "Assigned",
            ChangedByUserId = CurrentUserId,
            Notes = note
        });

        db.Notifications.Add(new Notification
        {
            UserId = officer.Id,
            IssueId = id,
            Message = $"New {req.Priority} ticket assigned: {issue.TicketCode} ({issue.Title})."
        });

        db.Notifications.Add(new Notification
        {
            UserId = issue.ReporterId,
            IssueId = id,
            Message = $"Your issue {issue.TicketCode} has been assigned to Field Officer {officer.FullName}."
        });

        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return Ok(new { message = "Issue assigned successfully." });
    }

    [Authorize(Roles = "Admin")]
    [HttpPatch("{id:int}/duplicate")]
    public async Task<IActionResult> MarkDuplicate(int id, MarkDuplicateRequest req)
    {
        if (id == req.ParentIssueId) return BadRequest(new { message = "An issue cannot be a duplicate of itself." });

        var issue = await db.CivicIssues.FindAsync(id);
        var parent = await db.CivicIssues.FindAsync(req.ParentIssueId);
        if (issue is null || parent is null) return NotFound();

        await using var tx = await db.Database.BeginTransactionAsync();

        var oldStatus = issue.Status;
        issue.ParentIssueId = parent.Id;
        issue.Status = "Duplicate";

        db.IssueStatusHistory.Add(new IssueStatusHistory
        {
            IssueId = id,
            OldStatus = oldStatus,
            NewStatus = "Duplicate",
            ChangedByUserId = CurrentUserId,
            Notes = req.Notes ?? $"Marked as duplicate of master ticket {parent.TicketCode}."
        });

        db.Notifications.Add(new Notification
        {
            UserId = issue.ReporterId,
            IssueId = id,
            Message = $"Ticket {issue.TicketCode} was linked to existing report {parent.TicketCode}."
        });

        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return Ok(new { message = "Marked as duplicate." });
    }

    [Authorize(Roles = "FieldOfficer,Admin")]
    [HttpPatch("{id:int}/status")]
    public async Task<IActionResult> UpdateStatus(int id, [FromForm] UpdateStatusFormRequest req)
    {
        var issue = await db.CivicIssues.FindAsync(id);
        if (issue is null) return NotFound();

        if (CurrentUserRole == "FieldOfficer" && issue.AssignedOfficerId != CurrentUserId)
            return Forbid();

        var allowed = new[] { "InProgress", "Resolved", "Triaged" };
        if (!allowed.Contains(req.NewStatus))
            return BadRequest(new { message = "Invalid status transition." });

        string? resolutionUrl = null;
        if (req.ResolutionPhoto is not null)
        {
            try
            {
                resolutionUrl = await fileStorage.SaveImageAsync(req.ResolutionPhoto);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        await using var tx = await db.Database.BeginTransactionAsync();

        var oldStatus = issue.Status;
        issue.Status = req.NewStatus;

        if (resolutionUrl is not null)
            issue.ResolutionPhotoUrl = resolutionUrl;

        if (req.NewStatus == "Resolved")
            issue.ResolvedAt = DateTime.UtcNow;

        db.IssueStatusHistory.Add(new IssueStatusHistory
        {
            IssueId = id,
            OldStatus = oldStatus,
            NewStatus = req.NewStatus,
            ChangedByUserId = CurrentUserId,
            Notes = req.Notes.Trim()
        });

        db.Notifications.Add(new Notification
        {
            UserId = issue.ReporterId,
            IssueId = id,
            Message = $"Status of {issue.TicketCode} updated to {req.NewStatus}: {req.Notes.Trim()}"
        });

        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return Ok(new { message = $"Status updated to {req.NewStatus}." });
    }

    [Authorize(Roles = "Citizen")]
    [HttpPost("{id:int}/feedback")]
    public async Task<IActionResult> SubmitFeedback(int id, FeedbackRequest req)
    {
        var issue = await db.CivicIssues.FindAsync(id);
        if (issue is null) return NotFound();
        if (issue.ReporterId != CurrentUserId) return Forbid();
        if (issue.Status != "Resolved") return BadRequest(new { message = "Only Resolved issues can be rated and closed." });

        await using var tx = await db.Database.BeginTransactionAsync();

        db.FeedbackRatings.Add(new FeedbackRating
        {
            IssueId = id,
            CitizenId = CurrentUserId,
            Rating = req.Rating,
            FeedbackText = req.FeedbackText?.Trim()
        });

        issue.Status = "Closed";
        db.IssueStatusHistory.Add(new IssueStatusHistory
        {
            IssueId = id,
            OldStatus = "Resolved",
            NewStatus = "Closed",
            ChangedByUserId = CurrentUserId,
            Notes = $"Citizen confirmed resolution with {req.Rating}/5 star rating."
        });

        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return Ok(new { message = "Thank you! Issue is now Closed." });
    }

    [Authorize(Roles = "Citizen")]
    [HttpPost("{id:int}/reopen")]
    public async Task<IActionResult> ReopenIssue(int id, ReopenRequest req)
    {
        var issue = await db.CivicIssues.FindAsync(id);
        if (issue is null) return NotFound();
        if (issue.ReporterId != CurrentUserId) return Forbid();
        if (issue.Status != "Resolved" || !issue.ResolvedAt.HasValue || (DateTime.UtcNow - issue.ResolvedAt.Value).TotalDays > 7)
            return BadRequest(new { message = "Issues can only be reopened within 7 days of resolution." });

        await using var tx = await db.Database.BeginTransactionAsync();

        issue.Status = "Reopened";
        issue.ResolvedAt = null;

        db.IssueStatusHistory.Add(new IssueStatusHistory
        {
            IssueId = id,
            OldStatus = "Resolved",
            NewStatus = "Reopened",
            ChangedByUserId = CurrentUserId,
            Notes = $"Reopened by citizen: {req.Reason.Trim()}"
        });

        if (issue.AssignedOfficerId.HasValue)
        {
            db.Notifications.Add(new Notification
            {
                UserId = issue.AssignedOfficerId.Value,
                IssueId = id,
                Message = $"Alert: Citizen reopened {issue.TicketCode} — {req.Reason.Trim()}"
            });
        }

        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return Ok(new { message = "Issue reopened for further action." });
    }
}
