using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Domain.Entities.Catalog;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;

namespace CraveDistrict.Infrastructure.Persistence.Repositories;

public class ProductRepository(ApplicationDbContext db) : GenericRepository<Product>(db), IProductRepository
{
    private IQueryable<Product> Active => Db.Products.AsNoTracking().Where(p => p.IsActive)
        .Include(p => p.Category).Include(p => p.Variants).Include(p => p.Addons).AsSplitQuery();

    public async Task<IReadOnlyList<Product>> GetPageAsync(string? category, string? search, int page, int pageSize, CancellationToken ct = default)
    {
        var query = Active;
        if (!string.IsNullOrWhiteSpace(category)) query = query.Where(p => p.Category!.Slug == category);
        if (!string.IsNullOrWhiteSpace(search)) query = query.Where(p => p.Name.Contains(search));
        return await query.OrderBy(p => p.Name).ThenBy(p => p.Id).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
    }

    public Task<Product?> GetBySlugAsync(string slug, CancellationToken ct = default) =>
        Active.FirstOrDefaultAsync(p => p.Slug == slug, ct);

    public Task<Product?> GetByIdWithVariantsAsync(int id, CancellationToken ct = default) =>
        Db.Products.Include(p => p.Variants).FirstOrDefaultAsync(p => p.Id == id, ct);

    public async Task<IReadOnlyList<Product>> GetActiveWithDetailsAsync(int[] ids, CancellationToken ct = default) =>
        await Db.Products.AsNoTracking().Where(p => p.IsActive && ids.Contains(p.Id))
            .Include(p => p.Variants).Include(p => p.Addons).AsSplitQuery().ToListAsync(ct);
}
