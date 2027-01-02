using System.ComponentModel.DataAnnotations;

namespace CraveDistrict.Application.Features.Authentication.DTOs;

public record ChangePasswordRequest([Required] string CurrentPassword, [Required] string NewPassword);

/// <summary>
/// A newly issued access token plus the raw refresh token. The refresh token only ever travels in the
/// HttpOnly cookie and is stored server-side as a SHA-256 hash.
/// </summary>
public record AuthTokens(string AccessToken, string RefreshToken, DateTime RefreshTokenExpiresAt);
