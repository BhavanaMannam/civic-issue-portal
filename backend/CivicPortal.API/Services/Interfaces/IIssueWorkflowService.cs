using CivicPortal.API.DTOs;
using CivicPortal.API.Models;

namespace CivicPortal.API.Services.Interfaces;

public interface IIssueWorkflowService
{
    IReadOnlyList<string> GetAllowedTransitions(string currentStatus, string userRole);
    Task<CivicIssue> AssignOfficerAsync(int issueId, AssignOfficerRequest request, int actingUserId);
    Task<CivicIssue> TransitionStatusAsync(int issueId, UpdateStatusRequest request, int actingUserId, string actingRole, string? resolutionPhotoUrl = null);
    Task<CivicIssue> LinkDuplicateAsync(int issueId, LinkDuplicateRequest request, int actingUserId);
    Task<string> GenerateTicketCodeAsync();
}
