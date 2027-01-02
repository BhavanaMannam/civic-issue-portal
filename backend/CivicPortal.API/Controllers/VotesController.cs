using System.Net;
using System.Security.Claims;
using CivicPortal.API.Data;
using CivicPortal.API.DTOs;
using CivicPortal.API.Middleware;
using CivicPortal.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CivicPortal.API.Controllers;

[ApiController]
public class VotesController(AppDbContext db) : ControllerBase
{
    [Authorize]
    [HttpPost("api/issues/{issueId:int}/vote")]
    [HttpPost("api/issues/{issueId:int}/votes")]
    public async Task<ActionResult<VoteToggleResponse>> ToggleUpvote(int issueId)
    {
        var userId = int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
            ? id
            : throw new UnauthorizedAccessException("Invalid user token.");

        VoteToggleResponse? response = null;

        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync();

            var issue = await db.CivicIssues.FirstOrDefaultAsync(i => i.Id == issueId)
                ?? throw new AppException("Issue not found.", (int)HttpStatusCode.NotFound);

            if (issue.Status is "Duplicate" or "Rejected")
            {
                throw new AppException("Cannot upvote a duplicate or rejected issue.");
            }

            var existing = await db.IssueVotes
                .FirstOrDefaultAsync(v => v.IssueId == issueId && v.UserId == userId);

            bool hasUpvoted;
            if (existing is not null)
            {
                db.IssueVotes.Remove(existing);
                issue.UpvoteCount = Math.Max(0, issue.UpvoteCount - 1);
                hasUpvoted = false;
            }
            else
            {
                db.IssueVotes.Add(new IssueVote
                {
                    IssueId = issueId,
                    UserId = userId,
                    CreatedAt = DateTime.UtcNow
                });
                issue.UpvoteCount += 1;
                hasUpvoted = true;
            }

            await db.SaveChangesAsync();
            await tx.CommitAsync();
            response = new VoteToggleResponse(issue.Id, issue.UpvoteCount, hasUpvoted);
        });

        return Ok(response);
    }
}
