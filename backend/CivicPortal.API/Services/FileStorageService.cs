using CivicPortal.API.Middleware;
using CivicPortal.API.Services.Interfaces;

namespace CivicPortal.API.Services;

public class FileStorageService(IWebHostEnvironment env, IConfiguration config) : IFileStorageService
{
    private static readonly HashSet<string> AllowedSubfolders = new(StringComparer.OrdinalIgnoreCase)
    {
        "evidence",
        "resolution"
    };

    public async Task<string> SaveImageAsync(IFormFile file, string subfolder)
    {
        if (file is null || file.Length == 0)
        {
            throw new AppException("Uploaded file is empty.");
        }

        if (!AllowedSubfolders.Contains(subfolder))
        {
            throw new AppException("Invalid upload target folder.");
        }

        var maxBytes = config.GetValue<long>("Upload:MaxFileSizeBytes", 5 * 1024 * 1024);
        if (file.Length > maxBytes)
        {
            throw new AppException($"File size exceeds the maximum limit of {maxBytes / (1024 * 1024)} MB.");
        }

        var allowedExtensions = config.GetSection("Upload:AllowedExtensions").Get<string[]>()
            ?? [".jpg", ".jpeg", ".png", ".webp"];

        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!allowedExtensions.Contains(ext, StringComparer.OrdinalIgnoreCase))
        {
            throw new AppException("Only JPG, JPEG, PNG, and WEBP image files are permitted.");
        }

        await using var stream = file.OpenReadStream();
        if (!await HasValidImageSignatureAsync(stream, ext))
        {
            throw new AppException("Uploaded file content does not match a valid image format.");
        }

        stream.Position = 0;

        var webRoot = env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot");
        var targetDir = Path.Combine(webRoot, "uploads", subfolder.ToLowerInvariant());
        Directory.CreateDirectory(targetDir);

        var fileName = $"{Guid.NewGuid():N}{ext}";
        var fullPath = Path.Combine(targetDir, fileName);

        await using var output = File.Create(fullPath);
        await stream.CopyToAsync(output);

        return $"/uploads/{subfolder.ToLowerInvariant()}/{fileName}";
    }

    public void DeleteFileIfExists(string? relativeUrl)
    {
        if (string.IsNullOrWhiteSpace(relativeUrl)) return;
        var cleanRel = relativeUrl.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
        var webRoot = env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot");
        var fullPath = Path.GetFullPath(Path.Combine(webRoot, cleanRel));
        var uploadsRoot = Path.GetFullPath(Path.Combine(webRoot, "uploads"));

        if (fullPath.StartsWith(uploadsRoot, StringComparison.OrdinalIgnoreCase) && File.Exists(fullPath))
        {
            File.Delete(fullPath);
        }
    }

    private static async Task<bool> HasValidImageSignatureAsync(Stream stream, string ext)
    {
        var header = new byte[12];
        var read = await stream.ReadAsync(header.AsMemory(0, header.Length));
        if (read < 4) return false;

        return ext switch
        {
            ".jpg" or ".jpeg" => header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF,
            ".png" => header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47,
            ".webp" => read >= 12
                && header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46
                && header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50,
            _ => false
        };
    }
}
