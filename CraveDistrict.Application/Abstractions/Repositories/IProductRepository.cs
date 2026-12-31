using CraveDistrict.Domain.Entities.Catalog;

namespace CraveDistrict.Application.Abstractions.Repositories;

public interface IProductRepository
{
    /// <summary>Active products with category, variants and add-ons, filtered and paged for the storefront.</summary>
    Task<IReadOnlyList<Product>> GetPageAsync(string? category, string? search, int page, int pageSize, CancellationToken ct = default);

    /// <summary>One active product with its category, variants and add-ons, by URL slug.</summary>
    Task<Product?> GetBySlugAsync(string slug, CancellationToken ct = default);

    /// <summary>Tracked product with variants, for admin edits.</summary>
    Task<Product?> GetByIdWithVariantsAsync(int id, CancellationToken ct = default);

    /// <summary>Active products with variants and add-ons, for pricing order lines.</summary>
    Task<IReadOnlyList<Product>> GetActiveWithDetailsAsync(int[] ids, CancellationToken ct = default);
}
