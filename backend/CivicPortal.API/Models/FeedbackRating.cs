using System.ComponentModel.DataAnnotations;

namespace CivicPortal.API.Models;

public class FeedbackRating
{
    public int Id { get; set; }

    public int IssueId { get; set; }
    public CivicIssue Issue { get; set; } = null!;

    public int CitizenId { get; set; }
    public User Citizen { get; set; } = null!;

    [Range(1, 5)]
    public int Stars { get; set; }

    [MaxLength(500)]
    public string? FeedbackText { get; set; }

    public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;
}
