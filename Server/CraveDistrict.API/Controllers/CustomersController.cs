using CraveDistrict.API.Filters;
using CraveDistrict.Application.Features.Customers.DTOs;
using CraveDistrict.Application.Features.Customers.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1/admin/customers"), Authorize(Roles = "Administrator,Manager"), AdminExceptionFilter]
public class CustomersController(ICustomerService customers) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List(string? search, CancellationToken ct) =>
        Ok(await customers.CustomersAsync(search, ct));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id, CancellationToken ct) =>
        await customers.CustomerAsync(id, ct) is { } customer ? Ok(customer) : NotFound();

    [HttpPost]
    public async Task<IActionResult> Add(CustomerInput input, CancellationToken ct)
    {
        await customers.AddAsync(input, ct);
        return NoContent();
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Edit(int id, CustomerInput input, CancellationToken ct)
    {
        await customers.UpdateAsync(id, input, ct);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Remove(int id, CancellationToken ct)
    {
        await customers.RemoveAsync(id, ct);
        return NoContent();
    }
}
