using CraveDistrict.API.Filters;
using CraveDistrict.Application.Features.Discounts.DTOs;
using CraveDistrict.Application.Features.Discounts.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1")]
public class DiscountsController(IDiscountService discounts) : ControllerBase
{
    /// <summary>Checks a promo code against a subtotal. Does not consume the code.</summary>
    [HttpPost("discounts/validate")]
    public async Task<IActionResult> Validate(DiscountValidationRequest request, CancellationToken ct) =>
        Ok(await discounts.ValidateAsync(request.Code, request.Subtotal, ct));

    [HttpGet("admin/discounts"), Authorize(Roles = "Administrator,Manager")]
    public async Task<IActionResult> List(CancellationToken ct) => Ok(await discounts.ListAsync(ct));

    [HttpPost("admin/discounts"), Authorize(Roles = "Administrator,Manager"), AdminExceptionFilter]
    public async Task<IActionResult> Add(DiscountInput input, CancellationToken ct)
    {
        await discounts.AddAsync(input, ct);
        return NoContent();
    }

    [HttpPut("admin/discounts/{id:int}"), Authorize(Roles = "Administrator,Manager"), AdminExceptionFilter]
    public async Task<IActionResult> Edit(int id, DiscountInput input, CancellationToken ct)
    {
        await discounts.UpdateAsync(id, input, ct);
        return NoContent();
    }

    [HttpDelete("admin/discounts/{id:int}"), Authorize(Roles = "Administrator,Manager"), AdminExceptionFilter]
    public async Task<IActionResult> Remove(int id, CancellationToken ct)
    {
        await discounts.RemoveAsync(id, ct);
        return NoContent();
    }
}
