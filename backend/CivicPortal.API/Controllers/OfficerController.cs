using System.Security.Claims;
using CivicPortal.API.Data;
using CivicPortal.API.DTOs;
using CivicPortal.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CivicPortal.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "FieldOfficer,Admin")]
public class OfficerController(
    AppDbContext db,
    IIssueWorkflowService workflowService,
    IFileStorageService fileStorage,
    ISlaService slaService) : ControllerBase
{
    [HttpGet("queue")]
    [HttpGet("assigned")]
    public async Task<ActionResult<IReadOnlyList<IssueSummaryDto>>> GetQueue(
        [FromQuery] string? status = null,
        [FromQuery] bool assignedToMeOnly = true,
        [FromQuery] bool overdueOnly = false)
    {
        var userId = GetUserId();
        var role = User.FindFirstValue(ClaimTypes.Role) ?? "FieldOfficer";

        var query = db.CivicIssues
            .AsNoTracking()
            .Include(i => i.Ward)
            .Include(i => i.Category)
            .Include(i => i.Reporter)
            .Include(i => i.AssignedOfficer)
            .Include(i => i.Comments)
            .Where(i => i.ParentIssueId == null);

        if (role == "FieldOfficer" && assignedToMeOnly)
        {
            query = query.Where(i => i.AssignedOfficerId == userId);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            query = query.Where(i => i.Status == status);
        }
        else
        {
            query = query.Where(i => i.Status != "Rejected" && i.Status != "Duplicate");
        }

        if (overdueOnly)
        {
            var now = DateTime.UtcNow;
            query = query.Where(i => i.SlaDueAt < now && i.Status != "Resolved" && i.Status != "Closed");
        }

        var items = await query
            .OrderBy(i => i.Status == "Resolved" || i.Status == "Closed" ? 1 : 0)
            .ThenBy(i => i.SlaDueAt)
            .ToListAsync();

        var upvotedIds = (await db.IssueVotes
            .AsNoTracking()
            .Where(v => v.UserId == userId)
            .Select(v => v.IssueId)
            .ToListAsync()).ToHashSet();

        return Ok(items.Select(i => MapSummary(i, upvotedIds.Contains(i.Id))).ToList());
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("issues/{issueId:int}/assign")]
    public async Task<ActionResult<IssueSummaryDto>> AssignOfficer(int issueId, [FromBody] AssignOfficerRequest request)
    {
        var userId = GetUserId();
        await workflowService.AssignOfficerAsync(issueId, request, userId);
        return Ok(await LoadSummaryAsync(issueId, userId));
    }

    [HttpPatch("issues/{issueId:int}/status")]
    [RequestSizeLimit(10 * 1024 * 1024)]
    public async Task<ActionResult<IssueSummaryDto>> UpdateStatus(
        int issueId,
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
            issueId,
            new UpdateStatusRequest(newStatus, notes),
            userId,
            role,
            resolutionPhotoUrl
        );

        return Ok(await LoadSummaryAsync(issueId, userId));
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("issues/{issueId:int}/link-duplicate")]
    public async Task<ActionResult<IssueSummaryDto>> LinkDuplicate(int issueId, [FromBody] LinkDuplicateRequest request)
    {
        var userId = GetUserId();
        await workflowService.LinkDuplicateAsync(issueId, request, userId);
        return Ok(await LoadSummaryAsync(issueId, userId));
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

    private IssueSummaryDto MapSummary(Models.CivicIssue i, bool hasUpvoted)
    {
        var sla = slaService.Evaluate(i);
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
            i.Comments.Count,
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

    private int GetUserId() =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
            ? id
            : throw new UnauthorizedAccessException("Invalid user token.");
}
