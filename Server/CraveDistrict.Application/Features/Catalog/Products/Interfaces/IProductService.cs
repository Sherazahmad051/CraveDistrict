using CraveDistrict.Application.Features.Catalog.Products.DTOs;

namespace CraveDistrict.Application.Features.Catalog.Products.Interfaces;

public interface IProductService
{
    Task<IEnumerable<ProductDto>> ProductsAsync(string? category, string? search, int page, int pageSize, CancellationToken ct);
    Task<ProductDto?> ProductAsync(string slug, CancellationToken ct);
}
