using CraveDistrict.Application.Common.Interfaces;
using Microsoft.AspNetCore.Hosting;

namespace CraveDistrict.Infrastructure.Services;

/// <summary>Stores uploaded images in the API's "uploads" folder, ready for the product photo screen.</summary>
public class FileStorageService(IWebHostEnvironment env) : IFileStorageService
{
    private static readonly string[] Allowed = [".jpg", ".jpeg", ".png", ".webp"];

    public async Task<string> SaveAsync(Stream content, string fileName, CancellationToken ct = default)
    {
        var extension = Path.GetExtension(fileName).ToLowerInvariant();
        if (!Allowed.Contains(extension)) throw new ArgumentException("Only JPG, PNG and WebP images are allowed.");
        var folder = UploadsFolder();
        Directory.CreateDirectory(folder);
        var name = $"{Guid.NewGuid():N}{extension}";
        await using (var file = File.Create(Path.Combine(folder, name)))
            await content.CopyToAsync(file, ct);
        return $"uploads/{name}";
    }

    public Task DeleteAsync(string relativePath, CancellationToken ct = default)
    {
        // Only delete inside the uploads folder; ignore paths that try to escape it.
        var folder = UploadsFolder();
        var full = Path.GetFullPath(Path.Combine(env.ContentRootPath, relativePath));
        if (full.StartsWith(folder + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) && File.Exists(full))
            File.Delete(full);
        return Task.CompletedTask;
    }

    private string UploadsFolder() => Path.GetFullPath(Path.Combine(env.ContentRootPath, "uploads"));
}
