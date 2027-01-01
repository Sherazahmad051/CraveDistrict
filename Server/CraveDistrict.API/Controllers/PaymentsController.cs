using CraveDistrict.Application.Features.Payments.DTOs;
using CraveDistrict.Application.Features.POS.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1")]
public class PaymentsController(IPosService pos) : ControllerBase
{
    [HttpPost("pos/orders/{number}/payment"), Authorize(Roles = "Administrator,Manager,Cashier")]
    public async Task<IActionResult> Pay(string number, PayRequest request, CancellationToken ct)
    {
        try
        {
            var result = await pos.PayAsync(number, request, ct);
            return result is null ? NotFound() : Ok(new { result.Change });
        }
        catch (InvalidOperationException e) { return Problem(e.Message, statusCode: 409); }
        catch (DbUpdateException) { return Problem("The order changed. Check the order list.", statusCode: 409); }
    }
}
