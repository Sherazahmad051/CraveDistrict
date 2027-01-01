using CraveDistrict.Application.Features.Billing.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1/billing"), Authorize(Roles = "Administrator,Manager,Cashier")]
public class BillingController(IBillingService billing) : ControllerBase
{
    /// <summary>Bill for an order with restaurant details and payment state; works before and after payment.</summary>
    [HttpGet("orders/{number}")]
    public async Task<IActionResult> Bill(string number, CancellationToken ct) =>
        await billing.BillAsync(number, ct) is { } bill ? Ok(bill) : NotFound();
}
