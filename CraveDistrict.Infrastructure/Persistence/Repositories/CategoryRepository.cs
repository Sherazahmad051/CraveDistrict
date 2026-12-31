using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Domain.Entities.Catalog;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;

namespace CraveDistrict.Infrastructure.Persistence.Repositories;

public class CategoryRepository(ApplicationDbContext db) : GenericRepository<Category>(db), ICategoryRepository
{
    public async Task<IReadOnlyList<Category>> GetAllAsync(CancellationToken ct = default) =>
        await Db.Categories.AsNoTracking().OrderBy(c => c.SortOrder).ToListAsync(ct);

    public Task<Category?> GetBySlugAsync(string slug, CancellationToken ct = default) =>
        Db.Categories.FirstOrDefaultAsync(c => c.Slug == slug, ct);
}
