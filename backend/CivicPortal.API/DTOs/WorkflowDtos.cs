using System.ComponentModel.DataAnnotations;

namespace CivicPortal.API.DTOs;

public record AssignOfficerRequest(
    [Range(1, int.MaxValue)] int OfficerId,
    string? Priority,
    [MaxLength(500)] string? Notes
);

public record UpdateStatusRequest(
    [Required, MaxLength(20)] string NewStatus,
    [MaxLength(500)] string? Notes
);

public record LinkDuplicateRequest(
    [Range(1, int.MaxValue)] int ParentIssueId,
    [MaxLength(500)] string? Notes
);

public record CreateCommentRequest(
    [Required, MinLength(2), MaxLength(1000)] string Content,
    bool IsInternalNote = false
);

public record SubmitFeedbackRequest(
    [Range(1, 5)] int Stars,
    [MaxLength(500)] string? FeedbackText
);

public record ReopenIssueRequest(
    [Required, MinLength(5), MaxLength(500)] string Reason
);

public record VoteToggleResponse(
    int IssueId,
    int UpvoteCount,
    bool HasUpvoted
);

public record NotificationDto(
    int Id,
    int? IssueId,
    string? TicketCode,
    string Title,
    string Message,
    string Type,
    bool IsRead,
    DateTime CreatedAt
);

public record UnreadCountDto(int Count);
