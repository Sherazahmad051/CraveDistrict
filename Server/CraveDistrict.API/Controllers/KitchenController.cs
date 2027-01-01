using CraveDistrict.Application.Features.Kitchen.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1/kitchen"), Authorize(Roles = "Administrator,Manager,Kitchen")]
public class KitchenController(IKitchenQuery query) : ControllerBase
{
    [HttpGet("orders")]
    public async Task<IActionResult> Orders(CancellationToken ct) => Ok(await query.ActiveAsync(ct));
}
