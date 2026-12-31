namespace CivicPortal.API.Services.Interfaces;

public interface IFileStorageService
{
    Task<string> SaveImageAsync(IFormFile file, string subfolder);
    void DeleteFileIfExists(string? relativeUrl);
}
