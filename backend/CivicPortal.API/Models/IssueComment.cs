using System.ComponentModel.DataAnnotations;

namespace CivicPortal.API.Models;

public class IssueComment
{
    public int Id { get; set; }

    public int IssueId { get; set; }
    public CivicIssue Issue { get; set; } = null!;

    public int UserId { get; set; }
    public User User { get; set; } = null!;

    [Required, MaxLength(1000)]
    public string Content { get; set; } = string.Empty;

    public bool IsInternalNote { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
