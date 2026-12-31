using System.ComponentModel.DataAnnotations;

namespace CivicPortal.API.DTOs;

public record RegisterRequest(
    [Required, MaxLength(100)] string FullName,
    [Required, EmailAddress, MaxLength(150)] string Email,
    [MaxLength(20)] string? Phone,
    [Required, MinLength(6), MaxLength(100)] string Password,
    int? WardId
);

public record LoginRequest(
    [Required, EmailAddress] string Email,
    [Required] string Password
);

public record AuthResponse(
    string Token,
    DateTime ExpiresAt,
    UserProfileDto User
);

public record UserProfileDto(
    int Id,
    string FullName,
    string Email,
    string? Phone,
    string Role,
    string? Department,
    int? WardId,
    string? WardName
);

public record OfficerSummaryDto(
    int Id,
    string FullName,
    string Email,
    string? Department,
    int ActiveAssignedCount,
    int ResolvedCount
);
