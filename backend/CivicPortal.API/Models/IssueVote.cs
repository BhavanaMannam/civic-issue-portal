namespace CivicPortal.API.Models;

public class IssueVote
{
    public int IssueId { get; set; }
    public CivicIssue Issue { get; set; } = null!;

    public int UserId { get; set; }
    public User User { get; set; } = null!;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
