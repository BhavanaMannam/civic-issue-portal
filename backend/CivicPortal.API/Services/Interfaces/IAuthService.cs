using CivicPortal.API.DTOs;

namespace CivicPortal.API.Services.Interfaces;

public interface IAuthService
{
    Task<AuthResponse> RegisterAsync(RegisterRequest request);
    Task<AuthResponse> LoginAsync(LoginRequest request);
    Task<UserProfileDto?> GetProfileAsync(int userId);
    Task<IReadOnlyList<OfficerSummaryDto>> GetOfficersAsync();
}
