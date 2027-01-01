using CraveDistrict.API.Filters;
using CraveDistrict.Application.Abstractions.Services;
using CraveDistrict.Application.Features.Catalog.Products.DTOs;
using CraveDistrict.Application.Features.Catalog.Products.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1")]
public class ProductsController(IProductService products, IAdminService admin) : ControllerBase
{
    [HttpGet("products")]
    public async Task<IActionResult> List(string? category, string? search, CancellationToken ct, int page = 1, int pageSize = 24) =>
        Ok(await products.ProductsAsync(category, search, page, pageSize, ct));

    [HttpGet("products/{slug}")]
    public async Task<IActionResult> Get(string slug, CancellationToken ct) =>
        await products.ProductAsync(slug, ct) is { } p ? Ok(p) : NotFound();

    [HttpGet("admin/products"), Authorize(Roles = "Administrator,Manager")]
    public async Task<IActionResult> AdminList(CancellationToken ct) => Ok(await admin.ProductsAsync(ct));

    [HttpPost("admin/products"), Authorize(Roles = "Administrator,Manager"), AdminExceptionFilter]
    public async Task<IActionResult> Add(ProductInput input, CancellationToken ct)
    {
        await admin.SaveProductAsync(null, input, ct);
        return NoContent();
    }

    [HttpPut("admin/products/{id:int}"), Authorize(Roles = "Administrator,Manager"), AdminExceptionFilter]
    public async Task<IActionResult> Edit(int id, ProductInput input, CancellationToken ct)
    {
        await admin.SaveProductAsync(id, input, ct);
        return NoContent();
    }
}
