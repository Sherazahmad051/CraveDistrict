using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Application.Features.Catalog.Products.DTOs;
using CraveDistrict.Application.Features.Catalog.Products.Interfaces;
using CraveDistrict.Domain.Entities.Catalog;

namespace CraveDistrict.Application.Features.Catalog.Products.Services;

public class ProductService(IProductRepository repository) : IProductService
{
    public async Task<IEnumerable<ProductDto>> ProductsAsync(string? category, string? search, int page, int pageSize, CancellationToken ct) =>
        (await repository.GetPageAsync(category, search, Math.Clamp(page, 1, 10_000), Math.Clamp(pageSize, 1, 100), ct)).Select(Map);

    public async Task<ProductDto?> ProductAsync(string slug, CancellationToken ct) =>
        await repository.GetBySlugAsync(slug, ct) is { } p ? Map(p) : null;

    private static ProductDto Map(Product p) => new(p.Id, p.Slug, p.Name, p.Description, p.Category!.Slug,
        p.IsFeatured, p.StartingPrice(),
        p.Variants.OrderBy(v => v.Price).Select(v => new OptionDto(v.Id, v.Name, v.Price)).ToList(),
        p.Addons.Select(a => new OptionDto(a.Id, a.Name, a.Price)).ToList());
}
