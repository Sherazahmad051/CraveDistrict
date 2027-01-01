using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Application.Features.Catalog.Categories.DTOs;
using CraveDistrict.Application.Features.Catalog.Categories.Interfaces;

namespace CraveDistrict.Application.Features.Catalog.Categories.Services;

public class CategoryService(ICategoryRepository repository) : ICategoryService
{
    public async Task<IEnumerable<CategoryDto>> CategoriesAsync(CancellationToken ct) =>
        (await repository.GetAllAsync(ct)).Select(c => new CategoryDto(c.Slug, c.Name));
}
