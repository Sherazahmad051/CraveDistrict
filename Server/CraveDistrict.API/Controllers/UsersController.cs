using CraveDistrict.API.Filters;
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
}
