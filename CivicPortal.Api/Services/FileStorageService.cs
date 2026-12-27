namespace CivicPortal.Api.Services;

public class FileStorageService(IWebHostEnvironment env)
{
    private static readonly HashSet<string> AllowedExtensions = [".jpg", ".jpeg", ".png"];
    private static readonly HashSet<string> AllowedMimeTypes = ["image/jpeg", "image/png"];
    private const long MaxFileSizeBytes = 5 * 1024 * 1024; // 5 MB

    public async Task<string?> SaveImageAsync(IFormFile? file)
    {
        if (file is null || file.Length == 0) return null;

        if (file.Length > MaxFileSizeBytes)
            throw new InvalidOperationException("Image exceeds maximum allowed size of 5 MB.");

        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!AllowedExtensions.Contains(ext) || !AllowedMimeTypes.Contains(file.ContentType.ToLowerInvariant()))
            throw new InvalidOperationException("Only .jpg, .jpeg, and .png image files are allowed.");

        var uploadsRoot = Path.Combine(env.WebRootPath ?? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot"), "uploads");
        Directory.CreateDirectory(uploadsRoot);

        var fileName = $"{Guid.NewGuid():N}{ext}";
        var fullPath = Path.Combine(uploadsRoot, fileName);

        await using var stream = new FileStream(fullPath, FileMode.Create);
        await file.CopyToAsync(stream);

        return $"/uploads/{fileName}";
    }
}
