using System.ComponentModel.DataAnnotations;
using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Application.Common.Interfaces;
using CraveDistrict.Application.Features.Orders.DTOs;
using CraveDistrict.Application.Features.Orders.Interfaces;
using CraveDistrict.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1")]
public class OrdersController(IOrderService service, IOrderRepository orders, ICurrentUserService currentUser) : ControllerBase
{
    [HttpPost("orders"), EnableRateLimiting("orders")]
    public async Task<IActionResult> Place(PlaceOrder request,
        [FromHeader(Name = "Idempotency-Key"), Required, StringLength(64, MinimumLength = 16)] string key, CancellationToken ct)
    {
        try
        {
            var order = await service.PlaceAsync(request, key, ct);
            return Ok(new { order.Number, Token = order.TrackingToken, order.Subtotal, order.DiscountCode, order.DiscountAmount, order.Total });
        }
        catch (ArgumentException e) { return Problem(e.Message, statusCode: 400); }
    }

    /// <summary>Preview the server-calculated totals for a cart. Saves nothing and does not redeem promo codes.</summary>
    [HttpPost("orders/quote"), EnableRateLimiting("quote")]
    public async Task<IActionResult> Quote(QuoteOrder request, CancellationToken ct)
    {
        try
        {
            return Ok(await service.QuoteAsync(request, ct));
        }
        catch (ArgumentException e) { return Problem(e.Message, statusCode: 400); }
    }

    [HttpGet("tracking/{number}")]
    public async Task<IActionResult> Track(string number, string token, CancellationToken ct)
    {
        if (await orders.FindByNumberAsync(number, ct) is not { } o || o.TrackingToken != token) return NotFound();
        return Ok(new
        {
            o.Number, o.Status, o.Type, CreatedAt = AsUtc(o.CreatedAt),
            o.Subtotal, o.DiscountCode, o.DiscountAmount, o.Tax, o.DeliveryFee, o.Total,
            Items = o.Items.Select(i => new { i.Name, i.Variant, i.Addons, i.Quantity, i.UnitPrice, i.LineTotal }),
            StatusHistory = o.History.OrderBy(h => h.At).Select(h => new { Status = h.To, At = AsUtc(h.At) })
        });
    }

    /// <summary>Stored timestamps are UTC; SQL Server returns them without a kind, so mark them as UTC for clients.</summary>
    private static DateTime AsUtc(DateTime value) => DateTime.SpecifyKind(value, DateTimeKind.Utc);

    [HttpGet("orders"), Authorize(Roles = "Administrator,Manager,Cashier,Kitchen")]
    public async Task<IActionResult> List(CancellationToken ct, int page = 1) =>
        Ok((await orders.ListAsync(page, ct)).Select(o => new
        {
            o.Number, o.Status, o.Type, o.CreatedAt, o.Subtotal, o.DiscountCode, o.DiscountAmount, o.Total, Paid = o.Payment != null,
            Items = o.Items.Select(i => new { i.Name, i.Variant, i.Addons, i.Quantity })
        }));

    [HttpPost("orders/{number}/status/{next}"), Authorize(Roles = "Administrator,Manager,Cashier,Kitchen")]
    public async Task<IActionResult> Move(string number, OrderStatus next, CancellationToken ct)
    {
        var senior = currentUser.IsInRole("Administrator") || currentUser.IsInRole("Manager");
        var order = await orders.FindByNumberAsync(number, ct);
        if (order is null) return NotFound();
        if (!senior && !currentUser.IsInRole("Cashier") && next is not (OrderStatus.Preparing or OrderStatus.Ready)) return Forbid();
        if (next == OrderStatus.Cancelled && order.Status == OrderStatus.Preparing && !senior) return Forbid();
        try
        {
            order.MoveTo(next, currentUser.UserId);
            await orders.SaveAsync(ct);
            return NoContent();
        }
        catch (InvalidOperationException e) { return Problem(e.Message, statusCode: 409); }
        catch (DbUpdateConcurrencyException) { return Problem("The order changed. Reload it.", statusCode: 409); }
    }
}
