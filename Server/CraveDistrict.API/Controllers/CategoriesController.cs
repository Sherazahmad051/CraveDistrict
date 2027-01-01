using CraveDistrict.API.Filters;
using CraveDistrict.Application.Abstractions.Services;
using CraveDistrict.Application.Features.Catalog.Categories.DTOs;
using CraveDistrict.Application.Features.Catalog.Categories.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1")]
public class CategoriesController(ICategoryService categories, IAdminService admin) : ControllerBase
{
    [HttpGet("categories")]
    public async Task<IActionResult> List(CancellationToken ct) => Ok(await categories.CategoriesAsync(ct));

    [HttpPost("admin/categories"), Authorize(Roles = "Administrator,Manager"), AdminExceptionFilter]
    public async Task<IActionResult> Add(CategoryInput input, CancellationToken ct)
    {
        await admin.AddCategoryAsync(input, ct);
        return NoContent();
    }
}
