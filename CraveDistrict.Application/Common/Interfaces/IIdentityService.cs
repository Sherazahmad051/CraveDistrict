using CraveDistrict.Application.Features.Authentication.DTOs;
using CraveDistrict.Application.Features.Users.DTOs;

namespace CraveDistrict.Application.Common.Interfaces;

/// <summary>Authentication and staff account operations, independent of ASP.NET Identity types.</summary>
public interface IIdentityService
{
    /// <summary>Returns a signed JWT access token, or null when the email or password is wrong or the account is disabled.</summary>
    Task<string?> LoginAsync(LoginRequest request, CancellationToken ct = default);

    Task<IReadOnlyList<UserDto>> UsersAsync(CancellationToken ct = default);
    Task AddUserAsync(UserInput input, CancellationToken ct = default);
    Task SetUserActiveAsync(string id, bool active, string currentUserId, CancellationToken ct = default);
}
