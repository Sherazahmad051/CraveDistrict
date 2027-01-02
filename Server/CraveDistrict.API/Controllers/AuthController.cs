using CraveDistrict.API.Extensions;
using CraveDistrict.API.Security;
using CraveDistrict.Application.Common.Interfaces;
using CraveDistrict.Application.Features.Authentication.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1/auth")]
public class AuthController(IIdentityService identity) : ControllerBase
{
    /// <summary>Signs staff in. Response shape stays <c>{ accessToken }</c>; the refresh token is set as an HttpOnly cookie.</summary>
    [HttpPost("login"), EnableRateLimiting("login")]
    public async Task<IActionResult> Login(LoginRequest request, CancellationToken ct)
    {
        var tokens = await identity.LoginAsync(request, DeviceInfo(), ct);
        if (tokens is null) return Unauthorized();
        RefreshTokenCookie.Write(Response, tokens);
        return Ok(new { accessToken = tokens.AccessToken });
    }

    /// <summary>Rotates the refresh cookie and returns a fresh access token. Anonymous: the cookie is the credential.</summary>
    [HttpPost("refresh"), EnableRateLimiting("auth")]
    public async Task<IActionResult> Refresh(CancellationToken ct)
    {
        var tokens = await identity.RefreshAsync(RefreshTokenCookie.Read(Request), DeviceInfo(), ct);
        if (tokens is null)
        {
            RefreshTokenCookie.Delete(Response);
            return Unauthorized();
        }
        RefreshTokenCookie.Write(Response, tokens);
        return Ok(new { accessToken = tokens.AccessToken });
    }

    /// <summary>Revokes the refresh-token family of the presented cookie and clears it. Always 204.</summary>
    [HttpPost("logout"), EnableRateLimiting("auth")]
    public async Task<IActionResult> Logout(CancellationToken ct)
    {
        await identity.LogoutAsync(RefreshTokenCookie.Read(Request), ct);
        RefreshTokenCookie.Delete(Response);
        return NoContent();
    }

    /// <summary>Changes the signed-in user's password, revokes all of their sessions and clears the cookie.</summary>
    [HttpPost("change-password"), Authorize, EnableRateLimiting("auth")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request, CancellationToken ct)
    {
        await identity.ChangePasswordAsync(User.GetUserId(), request, ct);
        RefreshTokenCookie.Delete(Response);
        return NoContent();
    }

    private string? DeviceInfo()
    {
        var agent = Request.Headers.UserAgent.ToString();
        return string.IsNullOrWhiteSpace(agent) ? null : agent;
    }
}
