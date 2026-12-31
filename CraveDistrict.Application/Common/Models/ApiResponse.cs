namespace CraveDistrict.Application.Common.Models;

/// <summary>Standard envelope for future endpoints. Existing endpoints keep their original response shapes.</summary>
public record ApiResponse<T>(bool Success, T? Data, string? Message = null)
{
    public static ApiResponse<T> Ok(T data) => new(true, data);
    public static ApiResponse<T> Fail(string message) => new(false, default, message);
}
