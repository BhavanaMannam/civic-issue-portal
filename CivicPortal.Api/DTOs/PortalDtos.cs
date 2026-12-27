using System.ComponentModel.DataAnnotations;

namespace CivicPortal.Api.DTOs;

public record RegisterRequest(
    [Required, MaxLength(100)] string FullName,
    [Required, EmailAddress] string Email,
    [Required, MaxLength(20)] string Phone,
    [Required, MinLength(6)] string Password,
    int? WardId
);

public record LoginRequest([Required, EmailAddress] string Email, [Required] string Password);
public record AuthResponse(string Token, int UserId, string FullName, string Email, string Role, int? WardId);

public class CreateIssueFormRequest
{
    [Required] public int WardId { get; set; }
    [Required] public int CategoryId { get; set; }
    [Required, MaxLength(150)] public string Title { get; set; } = string.Empty;
    [Required] public string Description { get; set; } = string.Empty;
    [Required, MaxLength(250)] public string AddressLandmark { get; set; } = string.Empty;
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public IFormFile? EvidencePhoto { get; set; }
}

public record AssignIssueRequest([Required] string Priority, [Required] int AssignedOfficerId, string? Notes);
public record MarkDuplicateRequest([Required] int ParentIssueId, string? Notes);

public class UpdateStatusFormRequest
{
    [Required] public string NewStatus { get; set; } = string.Empty;
    [Required, MaxLength(400)] public string Notes { get; set; } = string.Empty;
    public IFormFile? ResolutionPhoto { get; set; }
}

public record CommentRequest([Required, MaxLength(600)] string CommentText);
public record FeedbackRequest([Range(1, 5)] int Rating, [MaxLength(400)] string? FeedbackText);
public record ReopenRequest([Required, MaxLength(400)] string Reason);

public record CategoryUpsertRequest(
    int? Id,
    [Required, MaxLength(80)] string Name,
    [Required, MaxLength(80)] string DepartmentName,
    [Range(1, 720)] int SlaHours,
    string? IconClass
);

public record WardUpsertRequest(
    int? Id,
    [Required, MaxLength(20)] string WardNumber,
    [Required, MaxLength(100)] string Name,
    [Required, MaxLength(80)] string ZoneName
);
