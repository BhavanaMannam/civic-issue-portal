using System.Net;
using System.Security.Claims;
using CivicPortal.API.Data;
using CivicPortal.API.DTOs;
using CivicPortal.API.Middleware;
using CivicPortal.API.Models;
using CivicPortal.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CivicPortal.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class IssuesController(
    AppDbContext db,
    ISlaService slaService,
    IIssueWorkflowService workflowService,
    IDuplicateFinderService duplicateFinder,
    IFileStorageService fileStorage,
    INotificationService notificationService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<PagedResult<IssueSummaryDto>>> GetIssues([FromQuery] IssueFilterQuery filter)
    {
        var page = Math.Max(1, filter.Page);
        var pageSize = Math.Clamp(filter.PageSize, 1, 50);
        var currentUserId = TryGetUserId();

        var query = BuildBaseQuery(filter);
        var totalCount = await query.CountAsync();

        query = filter.SortBy.ToLowerInvariant() switch
        {
            "oldest" => query.OrderBy(i => i.CreatedAt),
            "votes" => query.OrderByDescending(i => i.UpvoteCount).ThenByDescending(i => i.CreatedAt),
            "sla" => query.OrderBy(i => i.SlaDueAt),
            "priority" => query.OrderByDescending(i =>
                i.Priority == "Critical" ? 4 :
                i.Priority == "High" ? 3 :
                i.Priority == "Medium" ? 2 : 1)
                .ThenBy(i => i.SlaDueAt),
            _ => query.OrderByDescending(i => i.CreatedAt)
        };

        var items = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        var upvotedIds = await GetUpvotedIdsAsync(currentUserId, items.Select(i => i.Id).ToList());
        var dtos = items.Select(i => MapSummary(i, upvotedIds.Contains(i.Id))).ToList();
        var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);

        return Ok(new PagedResult<IssueSummaryDto>(dtos, totalCount, page, pageSize, Math.Max(1, totalPages)));
    }

    // FR-22: Lightweight marker endpoint for interactive Leaflet map view
    [HttpGet("map")]
    public async Task<ActionResult<IReadOnlyList<IssueMapMarkerDto>>> GetMapMarkers(
        [FromQuery] int? wardId = null,
        [FromQuery] int? categoryId = null,
        [FromQuery] string? status = null,
        [FromQuery] bool overdueOnly = false)
    {
        var query = db.CivicIssues
            .AsNoTracking()
            .Include(i => i.Ward)
            .Include(i => i.Category)
            .Where(i => i.ParentIssueId == null && i.Latitude != null && i.Longitude != null);

        if (wardId.HasValue) query = query.Where(i => i.WardId == wardId.Value);
        if (categoryId.HasValue) query = query.Where(i => i.CategoryId == categoryId.Value);
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(i => i.Status == status);
        if (overdueOnly)
        {
            var now = DateTime.UtcNow;
            query = query.Where(i =>
                i.SlaDueAt < now &&
                i.Status != "Resolved" && i.Status != "Closed" && i.Status != "Rejected" && i.Status != "Duplicate");
        }

        var items = await query
            .OrderByDescending(i => i.CreatedAt)
            .Take(500)
            .ToListAsync();

        var markers = items.Select(i =>
        {
            var sla = slaService.Evaluate(i);
            return new IssueMapMarkerDto(
                i.Id,
                i.TicketCode,
                i.Title,
                i.Status,
                i.Priority,
                i.Category.Name,
                i.Category.ColorHex,
                i.Ward.WardNumber,
                i.Latitude!.Value,
                i.Longitude!.Value,
                sla.Status,
                sla.IsOverdue,
                i.UpvoteCount
            );
        }).ToList();

        return Ok(markers);
    }

    [Authorize]
    [HttpGet("duplicates")]
    public async Task<ActionResult<IReadOnlyList<DuplicateCandidateDto>>> GetDuplicates(
        [FromQuery] int wardId,
        [FromQuery] int categoryId,
        [FromQuery] string? title = null,
        [FromQuery] decimal? latitude = null,
        [FromQuery] decimal? longitude = null)
    {
        return Ok(await duplicateFinder.FindPotentialDuplicatesAsync(
            new DuplicateCheckRequest(wardId, categoryId, title ?? "", latitude, longitude)));
    }

    [Authorize]
    [HttpPost("check-duplicates")]
    public async Task<ActionResult<IReadOnlyList<DuplicateCandidateDto>>> CheckDuplicates([FromBody] DuplicateCheckRequest request)
    {
        return Ok(await duplicateFinder.FindPotentialDuplicatesAsync(request));
    }

    [Authorize]
    [HttpGet("mine")]
    public async Task<ActionResult<IReadOnlyList<IssueSummaryDto>>> GetMyIssues([FromQuery] string? status = null)
    {
        var userId = GetUserId();
        var query = db.CivicIssues
            .AsNoTracking()
            .Include(i => i.Ward)
            .Include(i => i.Category)
            .Include(i => i.Reporter)
            .Include(i => i.AssignedOfficer)
            .Include(i => i.Comments)
            .Where(i => i.ReporterId == userId);

        if (!string.IsNullOrWhiteSpace(status))
        {
            query = query.Where(i => i.Status == status);
        }

        var items = await query.OrderByDescending(i => i.CreatedAt).ToListAsync();
        var upvotedIds = await GetUpvotedIdsAsync(userId, items.Select(i => i.Id).ToList());

        return Ok(items.Select(i => MapSummary(i, upvotedIds.Contains(i.Id))).ToList());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<IssueDetailDto>> GetById(int id)
    {
        var currentUserId = TryGetUserId();
        var currentRole = User.FindFirstValue(ClaimTypes.Role) ?? "";
        var isStaff = currentRole is "Admin" or "FieldOfficer";

        var issue = await db.CivicIssues
            .AsNoTracking()
            .Include(i => i.Ward)
            .Include(i => i.Category)
            .Include(i => i.Reporter)
            .Include(i => i.AssignedOfficer)
            .Include(i => i.StatusHistory).ThenInclude(h => h.ChangedByUser)
            .Include(i => i.Comments).ThenInclude(c => c.User)
            .Include(i => i.FeedbackRating).ThenInclude(f => f!.Citizen)
            .Include(i => i.DuplicateIssues)
            .FirstOrDefaultAsync(i => i.Id == id)
            ?? throw new AppException("Issue not found.", (int)HttpStatusCode.NotFound);

        var hasUpvoted = currentUserId.HasValue && await db.IssueVotes
            .AnyAsync(v => v.IssueId == id && v.UserId == currentUserId.Value);

        var history = issue.StatusHistory
            .OrderBy(h => h.ChangedAt)
            .Select(h => new StatusHistoryDto(
                h.Id,
                h.OldStatus,
                h.NewStatus,
                h.ChangedByUser.FullName,
                h.ChangedByUser.Role,
                h.Notes,
                h.ChangedAt
            )).ToList();

        var comments = issue.Comments
            .Where(c => isStaff || !c.IsInternalNote)
            .OrderBy(c => c.CreatedAt)
            .Select(c => new IssueCommentDto(
                c.Id,
                c.UserId,
                c.User.FullName,
                c.User.Role,
                c.Content,
                c.IsInternalNote,
                c.CreatedAt
            )).ToList();

        FeedbackDto? feedback = issue.FeedbackRating is null
            ? null
            : new FeedbackDto(
                issue.FeedbackRating.Id,
                issue.FeedbackRating.Stars,
                issue.FeedbackRating.FeedbackText,
                issue.FeedbackRating.Citizen.FullName,
                issue.FeedbackRating.SubmittedAt
            );

        var duplicates = issue.DuplicateIssues
            .OrderByDescending(d => d.CreatedAt)
            .Select(d => new LinkedDuplicateDto(d.Id, d.TicketCode, d.Title, d.Status, d.CreatedAt))
            .ToList();

        IReadOnlyList<string> allowedNext = [];
        if (currentUserId.HasValue)
        {
            var canAct = currentRole == "Admin"
                || (currentRole == "FieldOfficer" && issue.AssignedOfficerId == currentUserId.Value)
                || (currentRole == "Citizen" && issue.ReporterId == currentUserId.Value);

            if (canAct)
            {
                allowedNext = workflowService.GetAllowedTransitions(issue.Status, currentRole);
            }
        }

        return Ok(new IssueDetailDto(
            MapSummary(issue, hasUpvoted),
            issue.ResolutionNotes,
            history,
            comments,
            feedback,
            duplicates,
            allowedNext
        ));
    }

    [Authorize]
    [HttpPost]
    [RequestSizeLimit(10 * 1024 * 1024)]
    public async Task<ActionResult<IssueSummaryDto>> Create([FromForm] CreateIssueRequest request, IFormFile? evidencePhoto)
    {
        var userId = GetUserId();

        var ward = await db.Wards.FirstOrDefaultAsync(w => w.Id == request.WardId && w.IsActive)
            ?? throw new AppException("Selected ward was not found or is inactive.");

        var category = await db.IssueCategories.FirstOrDefaultAsync(c => c.Id == request.CategoryId && c.IsActive)
            ?? throw new AppException("Selected category was not found or is inactive.");

        if (request.ParentIssueId.HasValue && !await db.CivicIssues.AnyAsync(i => i.Id == request.ParentIssueId.Value))
        {
            throw new AppException("Referenced parent issue was not found.");
        }

        string? photoUrl = null;
        if (evidencePhoto is not null && evidencePhoto.Length > 0)
        {
            photoUrl = await fileStorage.SaveImageAsync(evidencePhoto, "evidence");
        }

        var now = DateTime.UtcNow;
        var priority = slaService.NormalizePriority(request.Priority);
        CivicIssue? createdIssue = null;

        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync();
            var ticketCode = await workflowService.GenerateTicketCodeAsync();

            var issue = new CivicIssue
            {
                TicketCode = ticketCode,
                ReporterId = userId,
                WardId = ward.Id,
                CategoryId = category.Id,
                ParentIssueId = request.ParentIssueId,
                Title = request.Title.Trim(),
                Description = request.Description.Trim(),
                AddressLandmark = request.AddressLandmark.Trim(),
                Latitude = request.Latitude,
                Longitude = request.Longitude,
                Priority = priority,
                Status = "Submitted",
                EvidencePhotoUrl = photoUrl,
                UpvoteCount = 1,
                CreatedAt = now,
                UpdatedAt = now,
                SlaDueAt = slaService.CalculateDueDate(category.SlaHours, priority, now)
            };

            db.CivicIssues.Add(issue);
            await db.SaveChangesAsync();

            db.IssueStatusHistory.Add(new IssueStatusHistory
            {
                IssueId = issue.Id,
                OldStatus = null,
                NewStatus = "Submitted",
                ChangedByUserId = userId,
                Notes = "Issue submitted by citizen.",
                ChangedAt = now
            });

            db.IssueVotes.Add(new IssueVote
            {
                IssueId = issue.Id,
                UserId = userId,
                CreatedAt = now
            });

            await db.SaveChangesAsync();
            await tx.CommitAsync();
            createdIssue = issue;
        });

        await notificationService.NotifyAdminsAsync(
            $"New Issue: {createdIssue!.TicketCode}",
            $"[{priority}] {createdIssue.Title} reported in {ward.WardNumber} ({category.Name}).",
            priority == "Critical" ? "SlaAlert" : "Info",
            createdIssue.Id
        );

        var created = await db.CivicIssues
            .AsNoTracking()
            .Include(i => i.Ward)
            .Include(i => i.Category)
            .Include(i => i.Reporter)
            .Include(i => i.AssignedOfficer)
            .Include(i => i.Comments)
            .FirstAsync(i => i.Id == createdIssue.Id);

        return CreatedAtAction(nameof(GetById), new { id = created.Id }, MapSummary(created, true));
    }

    // Spec Section 14 route: PATCH /api/issues/{id}/assign
    [Authorize(Roles = "Admin")]
    [HttpPatch("{id:int}/assign")]
    public async Task<ActionResult<IssueSummaryDto>> Assign(int id, [FromBody] AssignOfficerRequest request)
    {
        var userId = GetUserId();
        await workflowService.AssignOfficerAsync(id, request, userId);
        return Ok(await LoadSummaryAsync(id, userId));
    }

    // Spec Section 14 route: PATCH /api/issues/{id}/duplicate
    [Authorize(Roles = "Admin")]
    [HttpPatch("{id:int}/duplicate")]
    public async Task<ActionResult<IssueSummaryDto>> MarkDuplicate(int id, [FromBody] LinkDuplicateRequest request)
    {
        var userId = GetUserId();
        await workflowService.LinkDuplicateAsync(id, request, userId);
        return Ok(await LoadSummaryAsync(id, userId));
    }

    // Spec Section 14 route: PATCH /api/issues/{id}/status
    [Authorize(Roles = "FieldOfficer,Admin")]
    [HttpPatch("{id:int}/status")]
    [RequestSizeLimit(10 * 1024 * 1024)]
    public async Task<ActionResult<IssueSummaryDto>> UpdateStatus(
        int id,
        [FromForm] string newStatus,
        [FromForm] string? notes,
        IFormFile? resolutionPhoto)
    {
        var userId = GetUserId();
        var role = User.FindFirstValue(ClaimTypes.Role) ?? "FieldOfficer";

        string? resolutionPhotoUrl = null;
        if (resolutionPhoto is not null && resolutionPhoto.Length > 0)
        {
            resolutionPhotoUrl = await fileStorage.SaveImageAsync(resolutionPhoto, "resolution");
        }

        await workflowService.TransitionStatusAsync(
            id,
            new UpdateStatusRequest(newStatus, notes),
            userId,
            role,
            resolutionPhotoUrl
        );

        return Ok(await LoadSummaryAsync(id, userId));
    }

    [Authorize(Roles = "Citizen,Admin")]
    [HttpPatch("{id:int}/citizen-status")]
    public async Task<ActionResult<IssueSummaryDto>> CitizenStatusUpdate(int id, [FromBody] UpdateStatusRequest request)
    {
        var userId = GetUserId();
        var role = User.FindFirstValue(ClaimTypes.Role) ?? "Citizen";
        await workflowService.TransitionStatusAsync(id, request, userId, role);
        return Ok(await LoadSummaryAsync(id, userId));
    }

    // FR-17: Citizen reopens a Resolved issue within 7 days with mandatory reason
    [Authorize(Roles = "Citizen,Admin")]
    [HttpPost("{id:int}/reopen")]
    public async Task<ActionResult<IssueSummaryDto>> Reopen(int id, [FromBody] ReopenIssueRequest request)
    {
        var userId = GetUserId();
        var role = User.FindFirstValue(ClaimTypes.Role) ?? "Citizen";
        await workflowService.TransitionStatusAsync(id, new UpdateStatusRequest("Reopened", request.Reason), userId, role);
        return Ok(await LoadSummaryAsync(id, userId));
    }

    // FR-16: Submit 1-5 star rating and atomically close the resolved issue
    [Authorize]
    [HttpPost("{id:int}/feedback")]
    public async Task<ActionResult<FeedbackDto>> SubmitFeedback(int id, [FromBody] SubmitFeedbackRequest request)
    {
        var userId = GetUserId();
        FeedbackRating? savedRating = null;

        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync();

            var issue = await db.CivicIssues
                .Include(i => i.FeedbackRating)
                .FirstOrDefaultAsync(i => i.Id == id)
                ?? throw new AppException("Issue not found.", (int)HttpStatusCode.NotFound);

            if (issue.ReporterId != userId)
            {
                throw new AppException("Only the citizen who reported this issue can submit feedback.", (int)HttpStatusCode.Forbidden);
            }

            if (issue.Status is not ("Resolved" or "Closed"))
            {
                throw new AppException("Feedback can only be submitted once an issue is Resolved or Closed.");
            }

            if (issue.FeedbackRating is not null)
            {
                throw new AppException("Feedback has already been submitted for this issue.", (int)HttpStatusCode.Conflict);
            }

            var now = DateTime.UtcNow;
            var rating = new FeedbackRating
            {
                IssueId = issue.Id,
                CitizenId = userId,
                Stars = request.Stars,
                FeedbackText = request.FeedbackText?.Trim(),
                SubmittedAt = now
            };
            db.FeedbackRatings.Add(rating);

            if (issue.Status == "Resolved")
            {
                issue.Status = "Closed";
                issue.UpdatedAt = now;
                db.IssueStatusHistory.Add(new IssueStatusHistory
                {
                    IssueId = issue.Id,
                    OldStatus = "Resolved",
                    NewStatus = "Closed",
                    ChangedByUserId = userId,
                    Notes = string.IsNullOrWhiteSpace(request.FeedbackText)
                        ? $"Confirmed and closed by citizen with {request.Stars}/5 star rating."
                        : $"Confirmed and closed ({request.Stars}/5 stars): {request.FeedbackText.Trim()}",
                    ChangedAt = now
                });
            }

            await db.SaveChangesAsync();
            await tx.CommitAsync();
            savedRating = rating;
        });

        var citizen = await db.Users.AsNoTracking().FirstAsync(u => u.Id == userId);
        return StatusCode(StatusCodes.Status201Created,
            new FeedbackDto(savedRating!.Id, savedRating.Stars, savedRating.FeedbackText, citizen.FullName, savedRating.SubmittedAt));
    }

    private async Task<IssueSummaryDto> LoadSummaryAsync(int issueId, int userId)
    {
        var i = await db.CivicIssues
            .AsNoTracking()
            .Include(x => x.Ward)
            .Include(x => x.Category)
            .Include(x => x.Reporter)
            .Include(x => x.AssignedOfficer)
            .Include(x => x.Comments)
            .FirstAsync(x => x.Id == issueId);

        var hasUpvoted = await db.IssueVotes.AnyAsync(v => v.IssueId == issueId && v.UserId == userId);
        return MapSummary(i, hasUpvoted);
    }

    private IQueryable<CivicIssue> BuildBaseQuery(IssueFilterQuery filter)
    {
        var query = db.CivicIssues
            .AsNoTracking()
            .Include(i => i.Ward)
            .Include(i => i.Category)
            .Include(i => i.Reporter)
            .Include(i => i.AssignedOfficer)
            .Include(i => i.Comments)
            .AsQueryable();

        if (filter.ExcludeDuplicates && !string.Equals(filter.Status, "Duplicate", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(i => i.ParentIssueId == null);
        }

        if (filter.WardId.HasValue)
        {
            query = query.Where(i => i.WardId == filter.WardId.Value);
        }

        if (filter.CategoryId.HasValue)
        {
            query = query.Where(i => i.CategoryId == filter.CategoryId.Value);
        }

        if (!string.IsNullOrWhiteSpace(filter.Status))
        {
            query = query.Where(i => i.Status == filter.Status);
        }

        if (!string.IsNullOrWhiteSpace(filter.Priority))
        {
            query = query.Where(i => i.Priority == filter.Priority);
        }

        if (filter.OverdueOnly)
        {
            var now = DateTime.UtcNow;
            query = query.Where(i =>
                i.SlaDueAt < now &&
                i.Status != "Resolved" && i.Status != "Closed" && i.Status != "Rejected" && i.Status != "Duplicate");
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var term = filter.Search.Trim().ToLower();
            query = query.Where(i =>
                i.Title.ToLower().Contains(term) ||
                i.TicketCode.ToLower().Contains(term) ||
                i.AddressLandmark.ToLower().Contains(term) ||
                i.Description.ToLower().Contains(term));
        }

        return query;
    }

    private IssueSummaryDto MapSummary(CivicIssue i, bool hasUpvoted)
    {
        var sla = slaService.Evaluate(i);
        var isStaff = User.FindFirstValue(ClaimTypes.Role) is "Admin" or "FieldOfficer";
        var commentCount = isStaff ? i.Comments.Count : i.Comments.Count(c => !c.IsInternalNote);

        return new IssueSummaryDto(
            i.Id,
            i.TicketCode,
            i.Title,
            i.Description,
            i.AddressLandmark,
            i.WardId,
            i.Ward.WardNumber,
            i.Ward.Name,
            i.CategoryId,
            i.Category.Name,
            i.Category.IconClass,
            i.Category.ColorHex,
            i.Category.DepartmentName,
            i.Priority,
            i.Status,
            i.EvidencePhotoUrl,
            i.ResolutionPhotoUrl,
            i.Latitude,
            i.Longitude,
            i.UpvoteCount,
            hasUpvoted,
            commentCount,
            i.ParentIssueId,
            i.ReporterId,
            i.Reporter.FullName,
            i.AssignedOfficerId,
            i.AssignedOfficer?.FullName,
            i.SlaDueAt,
            i.ResolvedAt,
            i.CreatedAt,
            i.UpdatedAt,
            sla.Status,
            sla.RemainingHours,
            sla.IsOverdue
        );
    }

    private async Task<HashSet<int>> GetUpvotedIdsAsync(int? userId, List<int> issueIds)
    {
        if (!userId.HasValue || issueIds.Count == 0) return [];
        var ids = await db.IssueVotes
            .AsNoTracking()
            .Where(v => v.UserId == userId.Value && issueIds.Contains(v.IssueId))
            .Select(v => v.IssueId)
            .ToListAsync();
        return ids.ToHashSet();
    }

    private int? TryGetUserId() =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    private int GetUserId() =>
        TryGetUserId() ?? throw new UnauthorizedAccessException("Invalid user token.");
}
