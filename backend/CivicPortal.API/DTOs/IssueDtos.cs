using System.ComponentModel.DataAnnotations;

namespace CivicPortal.API.DTOs;

public class IssueFilterQuery
{
    public string? Search { get; set; }
    public int? WardId { get; set; }
    public int? CategoryId { get; set; }
    public string? Status { get; set; }
    public string? Priority { get; set; }
    public bool OverdueOnly { get; set; }
    public bool ExcludeDuplicates { get; set; } = true;
    public string SortBy { get; set; } = "newest"; // newest, oldest, votes, sla, priority
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 12;
}

public class CreateIssueRequest
{
    [Required, MaxLength(150)]
    public string Title { get; set; } = string.Empty;

    [Required, MinLength(10)]
    public string Description { get; set; } = string.Empty;

    [Required, MaxLength(250)]
    public string AddressLandmark { get; set; } = string.Empty;

    [Range(1, int.MaxValue)]
    public int WardId { get; set; }

    [Range(1, int.MaxValue)]
    public int CategoryId { get; set; }

    public string Priority { get; set; } = "Medium";
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public int? ParentIssueId { get; set; }
}

public record DuplicateCheckRequest(
    int WardId,
    int CategoryId,
    string Title,
    decimal? Latitude,
    decimal? Longitude
);

public record DuplicateCandidateDto(
    int Id,
    string TicketCode,
    string Title,
    string Status,
    string AddressLandmark,
    int UpvoteCount,
    double SimilarityScore,
    double? DistanceMeters,
    DateTime CreatedAt
);

public record IssueSummaryDto(
    int Id,
    string TicketCode,
    string Title,
    string Description,
    string AddressLandmark,
    int WardId,
    string WardNumber,
    string WardName,
    int CategoryId,
    string CategoryName,
    string CategoryIcon,
    string CategoryColor,
    string DepartmentName,
    string Priority,
    string Status,
    string? EvidencePhotoUrl,
    string? ResolutionPhotoUrl,
    decimal? Latitude,
    decimal? Longitude,
    int UpvoteCount,
    bool HasUpvoted,
    int CommentCount,
    int? ParentIssueId,
    int ReporterId,
    string ReporterName,
    int? AssignedOfficerId,
    string? AssignedOfficerName,
    DateTime SlaDueAt,
    DateTime? ResolvedAt,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    string SlaStatus,
    double SlaRemainingHours,
    bool IsOverdue
);

public record IssueDetailDto(
    IssueSummaryDto Issue,
    string? ResolutionNotes,
    IReadOnlyList<StatusHistoryDto> StatusHistory,
    IReadOnlyList<IssueCommentDto> Comments,
    FeedbackDto? Feedback,
    IReadOnlyList<LinkedDuplicateDto> Duplicates,
    IReadOnlyList<string> AllowedNextStatuses
);

public record StatusHistoryDto(
    int Id,
    string? OldStatus,
    string NewStatus,
    string ChangedByName,
    string ChangedByRole,
    string? Notes,
    DateTime ChangedAt
);

public record IssueCommentDto(
    int Id,
    int UserId,
    string AuthorName,
    string AuthorRole,
    string Content,
    bool IsInternalNote,
    DateTime CreatedAt
);

public record FeedbackDto(
    int Id,
    int Stars,
    string? FeedbackText,
    string CitizenName,
    DateTime SubmittedAt
);

public record LinkedDuplicateDto(
    int Id,
    string TicketCode,
    string Title,
    string Status,
    DateTime CreatedAt
);

public record IssueMapMarkerDto(
    int Id,
    string TicketCode,
    string Title,
    string Status,
    string Priority,
    string CategoryName,
    string CategoryColor,
    string WardNumber,
    decimal Latitude,
    decimal Longitude,
    string SlaStatus,
    bool IsOverdue,
    int UpvoteCount
);

public record PagedResult<T>(
    IReadOnlyList<T> Items,
    int TotalCount,
    int Page,
    int PageSize,
    int TotalPages
);
