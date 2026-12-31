using System.ComponentModel.DataAnnotations;

namespace CivicPortal.API.DTOs;

public record WardDto(
    int Id,
    string WardNumber,
    string Name,
    string ZoneName,
    decimal? CenterLatitude,
    decimal? CenterLongitude,
    bool IsActive,
    int OpenIssueCount
);

public record CreateWardRequest(
    [Required, MaxLength(20)] string WardNumber,
    [Required, MaxLength(100)] string Name,
    [Required, MaxLength(80)] string ZoneName,
    decimal? CenterLatitude,
    decimal? CenterLongitude
);

public record IssueCategoryDto(
    int Id,
    string Name,
    string DepartmentName,
    string? Description,
    int SlaHours,
    string IconClass,
    string ColorHex,
    bool IsActive,
    int OpenIssueCount
);

public record CreateCategoryRequest(
    [Required, MaxLength(80)] string Name,
    [Required, MaxLength(120)] string DepartmentName,
    [MaxLength(250)] string? Description,
    [Range(1, 720)] int SlaHours,
    [MaxLength(60)] string IconClass = "bi-exclamation-circle",
    [MaxLength(20)] string ColorHex = "#0d6efd"
);

public record UpdateCategoryRequest(
    [Required, MaxLength(80)] string Name,
    [Required, MaxLength(120)] string DepartmentName,
    [MaxLength(250)] string? Description,
    [Range(1, 720)] int SlaHours,
    [MaxLength(60)] string IconClass,
    [MaxLength(20)] string ColorHex,
    bool IsActive
);
