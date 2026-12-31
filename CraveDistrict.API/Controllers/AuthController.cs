using CraveDistrict.Application.Common.Interfaces;
using CraveDistrict.Application.Features.Authentication.DTOs;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1/auth")]
public class AuthController(IIdentityService identity) : ControllerBase
{
    [HttpPost("login"), EnableRateLimiting("login")]
    public async Task<IActionResult> Login(LoginRequest request, CancellationToken ct)
    {
        var token = await identity.LoginAsync(request, ct);
        return token is null ? Unauthorized() : Ok(new { accessToken = token });
    }
}
