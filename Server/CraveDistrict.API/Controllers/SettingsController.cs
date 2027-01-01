using CraveDistrict.API.Filters;
using CraveDistrict.Application.Features.Settings.DTOs;
using CraveDistrict.Application.Features.Settings.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1")]
public class SettingsController(ISettingsService settings) : ControllerBase
{
    /// <summary>Public restaurant profile and billing defaults (name, contact, tax rate, delivery fee).</summary>
    [HttpGet("settings")]
    public async Task<IActionResult> Get(CancellationToken ct) => Ok(await settings.GetAsync(ct));

    [HttpPut("admin/settings"), Authorize(Roles = "Administrator"), AdminExceptionFilter]
    public async Task<IActionResult> Update(SettingsInput input, CancellationToken ct)
    {
        await settings.UpdateAsync(input, ct);
        return NoContent();
    }
}
