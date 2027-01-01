namespace CraveDistrict.Application.Common.Interfaces;

/// <summary>Stores uploaded files such as product photos and returns a relative path.</summary>
public interface IFileStorageService
{
    Task<string> SaveAsync(Stream content, string fileName, CancellationToken ct = default);
    Task DeleteAsync(string relativePath, CancellationToken ct = default);
}
