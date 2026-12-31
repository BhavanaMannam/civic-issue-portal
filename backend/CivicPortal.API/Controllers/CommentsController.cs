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
[Route("api/issues/{issueId:int}/comments")]
public class CommentsController(AppDbContext db, INotificationService notificationService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<IssueCommentDto>>> GetComments(int issueId)
    {
        if (!await db.CivicIssues.AnyAsync(i => i.Id == issueId))
        {
            throw new AppException("Issue not found.", (int)HttpStatusCode.NotFound);
        }

        var role = User.FindFirstValue(ClaimTypes.Role) ?? "";
        var isStaff = role is "Admin" or "FieldOfficer";

        var query = db.IssueComments
            .AsNoTracking()
            .Include(c => c.User)
            .Where(c => c.IssueId == issueId);

        if (!isStaff)
        {
            query = query.Where(c => !c.IsInternalNote);
        }

        var comments = await query
            .OrderBy(c => c.CreatedAt)
            .Select(c => new IssueCommentDto(
                c.Id,
                c.UserId,
                c.User.FullName,
                c.User.Role,
                c.Content,
                c.IsInternalNote,
                c.CreatedAt
            ))
            .ToListAsync();

        return Ok(comments);
    }

    [Authorize]
    [HttpPost]
    public async Task<ActionResult<IssueCommentDto>> AddComment(int issueId, [FromBody] CreateCommentRequest request)
    {
        var userId = int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
            ? id
            : throw new UnauthorizedAccessException("Invalid user token.");

        var role = User.FindFirstValue(ClaimTypes.Role) ?? "Citizen";
        var isStaff = role is "Admin" or "FieldOfficer";

        var issue = await db.CivicIssues.FirstOrDefaultAsync(i => i.Id == issueId)
            ?? throw new AppException("Issue not found.", (int)HttpStatusCode.NotFound);

        var isInternal = isStaff && request.IsInternalNote;

        var comment = new IssueComment
        {
            IssueId = issueId,
            UserId = userId,
            Content = request.Content.Trim(),
            IsInternalNote = isInternal,
            CreatedAt = DateTime.UtcNow
        };

        db.IssueComments.Add(comment);
        await db.SaveChangesAsync();

        var author = await db.Users.AsNoTracking().FirstAsync(u => u.Id == userId);

        if (!isInternal && issue.ReporterId != userId)
        {
            await notificationService.CreateAsync(
                issue.ReporterId,
                $"New Comment on {issue.TicketCode}",
                $"{author.FullName} commented: {comment.Content}",
                "Comment",
                issue.Id
            );
        }

        if (issue.AssignedOfficerId.HasValue && issue.AssignedOfficerId.Value != userId)
        {
            await notificationService.CreateAsync(
                issue.AssignedOfficerId.Value,
                isInternal ? $"Internal Note: {issue.TicketCode}" : $"New Comment: {issue.TicketCode}",
                $"{author.FullName}: {comment.Content}",
                "Comment",
                issue.Id
            );
        }

        return StatusCode(StatusCodes.Status201Created, new IssueCommentDto(
            comment.Id,
            comment.UserId,
            author.FullName,
            author.Role,
            comment.Content,
            comment.IsInternalNote,
            comment.CreatedAt
        ));
    }
}
