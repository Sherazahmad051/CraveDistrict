using CraveDistrict.Application.Features.Catalog.Categories.DTOs;

namespace CraveDistrict.Application.Features.Catalog.Categories.Interfaces;

public interface ICategoryService
{
    Task<IEnumerable<CategoryDto>> CategoriesAsync(CancellationToken ct);
}
