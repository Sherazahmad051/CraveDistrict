using CraveDistrict.Application.Features.Kitchen.DTOs;
using CraveDistrict.Application.Features.Kitchen.Interfaces;
using CraveDistrict.Domain.Enums;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;

namespace CraveDistrict.Infrastructure.Services;

public class KitchenQuery(ApplicationDbContext db) : IKitchenQuery
{
    public async Task<IReadOnlyList<KitchenOrder>> ActiveAsync(CancellationToken ct)
    {
        var orders = await db.Orders.AsNoTracking().Include(o => o.Items)
            .Where(o => o.Status == OrderStatus.Confirmed || o.Status == OrderStatus.Preparing || o.Status == OrderStatus.Ready)
            .OrderBy(o => o.CreatedAt).ToListAsync(ct);
        return orders.Select(o => new KitchenOrder(o.Number, o.Status.ToString(), o.Type.ToString(), o.TableNumber,
            DateTime.SpecifyKind(o.CreatedAt, DateTimeKind.Utc),
            o.Items.Select(i => new KitchenItem(i.Name, i.Variant, i.Addons, i.Quantity)).ToList())).ToList();
    }
}
