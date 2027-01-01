using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Domain.Entities.Discounts;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;

namespace CraveDistrict.Infrastructure.Persistence.Repositories;

public class DiscountRepository(ApplicationDbContext db) : GenericRepository<Discount>(db), IDiscountRepository
{
    public async Task<IReadOnlyList<Discount>> ListAsync(CancellationToken ct = default) =>
        await Db.Discounts.AsNoTracking().OrderByDescending(d => d.Id).ToListAsync(ct);

    public Task<Discount?> GetByCodeAsync(string code, CancellationToken ct = default) =>
        Db.Discounts.FirstOrDefaultAsync(d => d.Code == code, ct);
}
