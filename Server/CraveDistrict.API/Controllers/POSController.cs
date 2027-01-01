using System.ComponentModel.DataAnnotations;
using CraveDistrict.Application.Features.POS.DTOs;
using CraveDistrict.Application.Features.POS.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1/pos"), Authorize(Roles = "Administrator,Manager,Cashier")]
public class POSController(IPosService pos) : ControllerBase
{
    [HttpPost("orders")]
    public async Task<IActionResult> Create(PosOrder request,
        [FromHeader(Name = "Idempotency-Key"), Required, StringLength(64, MinimumLength = 16)] string key, CancellationToken ct)
    {
        try
        {
            var result = await pos.CreateAsync(request, key, ct);
            return Ok(new { result.Number, result.Subtotal, result.DiscountCode, result.DiscountAmount, result.Total });
        }
        catch (ArgumentException e) { return Problem(e.Message, statusCode: 400); }
    }
}
