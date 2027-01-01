using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Domain.Entities.Ordering;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;

namespace CraveDistrict.Infrastructure.Persistence.Repositories;

public class OrderRepository(ApplicationDbContext db) : GenericRepository<Order>(db), IOrderRepository
{
    private IQueryable<Order> Full => Db.Orders.Include(o => o.Items).Include(o => o.History).Include(o => o.Payment).AsSplitQuery();

    public Task<Order?> FindByKeyAsync(string key, CancellationToken ct = default) =>
        Full.FirstOrDefaultAsync(o => o.IdempotencyKey == key, ct);

    public Task<Order?> FindByNumberAsync(string number, CancellationToken ct = default) =>
        Full.FirstOrDefaultAsync(o => o.Number == number, ct);

    public async Task<IReadOnlyList<Order>> ListAsync(int page, CancellationToken ct = default) =>
        await Full.AsNoTracking().OrderByDescending(o => o.CreatedAt).Skip((Math.Clamp(page, 1, 10_000) - 1) * 20).Take(20).ToListAsync(ct);

    public async Task<bool> TryAddAsync(Order order, CancellationToken ct = default)
    {
        Db.Orders.Add(order);
        try { await Db.SaveChangesAsync(ct); return true; }
        catch (DbUpdateException) { Db.ChangeTracker.Clear(); return false; }
    }

    public Task SaveAsync(CancellationToken ct = default) => Db.SaveChangesAsync(ct);
}
