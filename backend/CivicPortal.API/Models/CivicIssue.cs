using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CivicPortal.API.Models;

public class CivicIssue
{
    public int Id { get; set; }

    [Required, MaxLength(25)]
    public string TicketCode { get; set; } = string.Empty;

    public int ReporterId { get; set; }
    public User Reporter { get; set; } = null!;

    public int? AssignedOfficerId { get; set; }
    public User? AssignedOfficer { get; set; }

    public int WardId { get; set; }
    public Ward Ward { get; set; } = null!;

    public int CategoryId { get; set; }
    public IssueCategory Category { get; set; } = null!;

    public int? ParentIssueId { get; set; }
    public CivicIssue? ParentIssue { get; set; }

    [Required, MaxLength(150)]
    public string Title { get; set; } = string.Empty;

    [Required]
    public string Description { get; set; } = string.Empty;

    [Required, MaxLength(250)]
    public string AddressLandmark { get; set; } = string.Empty;

    [Column(TypeName = "decimal(9,6)")]
    public decimal? Latitude { get; set; }

    [Column(TypeName = "decimal(9,6)")]
    public decimal? Longitude { get; set; }

    [Required, MaxLength(15)]
    public string Priority { get; set; } = "Medium"; // Low, Medium, High, Critical

    [Required, MaxLength(20)]
    public string Status { get; set; } = "Submitted"; // Submitted, Assigned, InProgress, Resolved, Closed, Reopened, Rejected

    [MaxLength(500)]
    public string? EvidencePhotoUrl { get; set; }

    [MaxLength(500)]
    public string? ResolutionPhotoUrl { get; set; }

    [MaxLength(500)]
    public string? ResolutionNotes { get; set; }

    public int UpvoteCount { get; set; }
    public DateTime SlaDueAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<IssueStatusHistory> StatusHistory { get; set; } = new List<IssueStatusHistory>();
    public ICollection<IssueVote> Votes { get; set; } = new List<IssueVote>();
    public ICollection<IssueComment> Comments { get; set; } = new List<IssueComment>();
    public ICollection<CivicIssue> DuplicateIssues { get; set; } = new List<CivicIssue>();
    public FeedbackRating? FeedbackRating { get; set; }
}
