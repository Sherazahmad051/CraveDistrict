using CraveDistrict.API.Extensions;
using CraveDistrict.API.Filters;
using CraveDistrict.API.Security;
using CraveDistrict.Application.Common.Interfaces;
using CraveDistrict.Application.Features.Users.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1/admin/users"), Authorize(Roles = "Administrator"), AdminExceptionFilter]
public class UsersController(IIdentityService identity, ICurrentUserService currentUser) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct) => Ok(await identity.UsersAsync(ct));

    [HttpPost]
    public async Task<IActionResult> Add(UserInput input, CancellationToken ct)
    {
        await identity.AddUserAsync(input, ct);
        return NoContent();
    }

    [HttpPost("{id}/active/{active}")]
    public async Task<IActionResult> Active(string id, bool active, CancellationToken ct)
    {
        await identity.SetUserActiveAsync(id, active, currentUser.UserId, ct);
        return NoContent();
    }

    /// <summary>Sets a temporary password for a staff account and revokes all of its sessions.</summary>
    [HttpPost("{id}/reset-password")]
    public async Task<IActionResult> ResetPassword(string id, ResetPasswordRequest request, CancellationToken ct)
    {
        await identity.ResetPasswordAsync(id, request, ct);
        if (id == currentUser.UserId) RefreshTokenCookie.Delete(Response);
        return NoContent();
    }

    /// <summary>Replaces the user's role and revokes their sessions. Administrators cannot change their own role.</summary>
    [HttpPost("{id}/role")]
    public async Task<IActionResult> SetRole(string id, SetRoleRequest request, CancellationToken ct)
    {
        await identity.SetUserRoleAsync(id, request.Role, currentUser.UserId, ct);
        return NoContent();
    }
}
