using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Application.Features.Settings.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1/print"), Authorize(Roles = "Administrator,Manager,Cashier,Kitchen")]
public class PrintController(IOrderRepository orders, ISettingsService settings) : ControllerBase
{
    [HttpGet("receipt/{number}"), Authorize(Roles = "Administrator,Manager,Cashier")]
    public async Task<IActionResult> Receipt(string number, CancellationToken ct)
    {
        var o = await orders.FindByNumberAsync(number, ct);
        if (o is null) return NotFound();
        if (o.Payment is not { } pay) return Problem("The order is not paid yet.", statusCode: 409);
        var restaurant = await settings.GetAsync(ct);
        return Ok(new
        {
            Restaurant = restaurant.Name,
            restaurant.Address,
            restaurant.Phone,
            restaurant.ReceiptWidthMm,
            o.Number, o.Type, o.TableNumber,
            CreatedAt = DateTime.SpecifyKind(o.CreatedAt, DateTimeKind.Utc),
            Items = o.Items.Select(i => new { i.Name, i.Variant, i.Addons, i.Quantity, i.UnitPrice, i.LineTotal }),
            o.Subtotal, o.DiscountCode, o.DiscountAmount, o.Tax, o.DeliveryFee, o.Total,
            Payment = new { pay.Id, pay.Method, pay.Tendered, pay.Change }
        });
    }

    [HttpGet("kot/{number}")]
    public async Task<IActionResult> KitchenTicket(string number, CancellationToken ct)
    {
        var o = await orders.FindByNumberAsync(number, ct);
        return o is null ? NotFound() : Ok(new
        {
            o.Number, o.Type, o.TableNumber,
            CreatedAt = DateTime.SpecifyKind(o.CreatedAt, DateTimeKind.Utc),
            Items = o.Items.Select(i => new { i.Name, i.Variant, i.Addons, i.Quantity })
        });
    }
}
