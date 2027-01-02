using CraveDistrict.Application.Features.Authentication.DTOs;
using CraveDistrict.Application.Features.Users.DTOs;

namespace CraveDistrict.Application.Common.Interfaces;

/// <summary>Authentication and staff account operations, independent of ASP.NET Identity types.</summary>
public interface IIdentityService
{
    /// <summary>
    /// Returns a signed JWT access token and a new refresh token, or null when the email or password is
    /// wrong or the account is disabled/locked out.
    /// </summary>
    Task<AuthTokens?> LoginAsync(LoginRequest request, string? deviceInfo = null, CancellationToken ct = default);

    /// <summary>
    /// Rotates a refresh token: the presented token is revoked, a new one is issued in the same family and a
    /// fresh access token is returned. Returns null when the token is unknown, expired, revoked (replaying a
    /// rotated or logged-out token revokes the whole family) or the account is no longer allowed to sign in.
    /// </summary>
    Task<AuthTokens?> RefreshAsync(string? refreshToken, string? deviceInfo = null, CancellationToken ct = default);

    /// <summary>Revokes the refresh-token family the presented token belongs to. Safe to call with an unknown token.</summary>
    Task LogoutAsync(string? refreshToken, CancellationToken ct = default);

    /// <summary>
    /// True while the access token's security stamp matches the account and the account is neither deleted
    /// nor locked out/disabled. Called for every authenticated request whose token carries a stamp claim.
    /// </summary>
    Task<bool> IsSessionValidAsync(string userId, string? securityStamp, CancellationToken ct = default);

    /// <summary>Changes the signed-in user's password and revokes all of their refresh tokens.</summary>
    Task ChangePasswordAsync(string userId, ChangePasswordRequest request, CancellationToken ct = default);

    /// <summary>Administrator: sets a temporary password and revokes all of the target user's refresh tokens.</summary>
    Task ResetPasswordAsync(string id, ResetPasswordRequest request, CancellationToken ct = default);

    /// <summary>Administrator: replaces the user's role (staff may not change their own role) and revokes their sessions.</summary>
    Task SetUserRoleAsync(string id, string role, string currentUserId, CancellationToken ct = default);

    Task<IReadOnlyList<UserDto>> UsersAsync(CancellationToken ct = default);
    Task AddUserAsync(UserInput input, CancellationToken ct = default);
    Task SetUserActiveAsync(string id, bool active, string currentUserId, CancellationToken ct = default);
}
