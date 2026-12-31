using CraveDistrict.API.Filters;
using CraveDistrict.Application.Abstractions.Services;
using CraveDistrict.Application.Common.Interfaces;
using CraveDistrict.Application.Features.Inventory.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1/admin/inventory"), Authorize(Roles = "Administrator,Manager"), AdminExceptionFilter]
public class InventoryController(IAdminService admin, ICurrentUserService currentUser) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Items(CancellationToken ct) => Ok(await admin.ItemsAsync(ct));

    [HttpPost]
    public async Task<IActionResult> AddItem(ItemInput input, CancellationToken ct)
    {
        await admin.AddItemAsync(input, ct);
        return NoContent();
    }

    [HttpPost("{id:int}/stock")]
    public async Task<IActionResult> Stock(int id, StockInput input, CancellationToken ct)
    {
        await admin.MoveStockAsync(id, input, currentUser.UserId, ct);
        return NoContent();
    }
}
