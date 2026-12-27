using System.ComponentModel.DataAnnotations;

namespace CivicPortal.Api.Models;

public class IssueStatusHistory
{
    public int Id { get; set; }
    public int IssueId { get; set; }
    public CivicIssue Issue { get; set; } = null!;
    [MaxLength(20)] public string? OldStatus { get; set; }
    [Required, MaxLength(20)] public string NewStatus { get; set; } = string.Empty;
    public int ChangedByUserId { get; set; }
    public User ChangedByUser { get; set; } = null!;
    [Required, MaxLength(400)] public string Notes { get; set; } = string.Empty;
    public DateTime ChangedAt { get; set; } = DateTime.UtcNow;
}

public class IssueVote
{
    public int IssueId { get; set; }
    public CivicIssue Issue { get; set; } = null!;
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class IssueComment
{
    public int Id { get; set; }
    public int IssueId { get; set; }
    public CivicIssue Issue { get; set; } = null!;
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    [Required, MaxLength(600)] public string CommentText { get; set; } = string.Empty;
    public bool IsOfficialNote { get; set; } = false;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class FeedbackRating
{
    public int Id { get; set; }
    public int IssueId { get; set; }
    public CivicIssue Issue { get; set; } = null!;
    public int CitizenId { get; set; }
    public User Citizen { get; set; } = null!;
    [Range(1, 5)] public int Rating { get; set; }
    [MaxLength(400)] public string? FeedbackText { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class Notification
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public int IssueId { get; set; }
    public CivicIssue Issue { get; set; } = null!;
    [Required, MaxLength(300)] public string Message { get; set; } = string.Empty;
    public bool IsRead { get; set; } = false;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
