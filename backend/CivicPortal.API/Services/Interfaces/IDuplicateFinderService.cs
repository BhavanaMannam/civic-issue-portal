using CivicPortal.API.DTOs;

namespace CivicPortal.API.Services.Interfaces;

public interface IDuplicateFinderService
{
    Task<IReadOnlyList<DuplicateCandidateDto>> FindPotentialDuplicatesAsync(DuplicateCheckRequest request);
}
