using System.ComponentModel.DataAnnotations;

namespace CivicPortal.API.Models;

public class IssueStatusHistory
{
    public int Id { get; set; }

    public int IssueId { get; set; }
    public CivicIssue Issue { get; set; } = null!;

    [MaxLength(20)]
    public string? OldStatus { get; set; }

    [Required, MaxLength(20)]
    public string NewStatus { get; set; } = string.Empty;

    public int ChangedByUserId { get; set; }
    public User ChangedByUser { get; set; } = null!;

    [MaxLength(500)]
    public string? Notes { get; set; }

    public DateTime ChangedAt { get; set; } = DateTime.UtcNow;
}
