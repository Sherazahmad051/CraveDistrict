using CraveDistrict.Application.Features.Authentication.DTOs;

namespace CraveDistrict.API.Security;

/// <summary>
/// The HttpOnly refresh cookie shared by the auth endpoints and the admin reset-password endpoint.
/// It is only sent to /api/v1/auth. SameSite=None + Secure because the Angular dev server
/// (http://localhost:4200) and the API (https://localhost:7100) are different sites.
/// </summary>
public static class RefreshTokenCookie
{
    public const string Name = "crave_refresh";
    private const string Scope = "/api/v1/auth";

    public static string? Read(HttpRequest request) => request.Cookies[Name];

    public static void Write(HttpResponse response, AuthTokens tokens) =>
        response.Cookies.Append(Name, tokens.RefreshToken, Options(
            new DateTimeOffset(DateTime.SpecifyKind(tokens.RefreshTokenExpiresAt, DateTimeKind.Utc))));

    public static void Delete(HttpResponse response) =>
        response.Cookies.Append(Name, "", Options(DateTimeOffset.UnixEpoch));

    private static CookieOptions Options(DateTimeOffset expires) => new()
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.None,
        Path = Scope,
        Expires = expires,
        IsEssential = true,
    };
}
