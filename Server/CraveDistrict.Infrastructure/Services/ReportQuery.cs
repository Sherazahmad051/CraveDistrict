using CraveDistrict.Application.Features.Reports.DTOs;
using CraveDistrict.Application.Features.Reports.Interfaces;
using CraveDistrict.Domain.Enums;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;

namespace CraveDistrict.Infrastructure.Services;

public class ReportQuery(ApplicationDbContext db) : IReportQuery
{
    private static readonly TimeSpan Local = TimeSpan.FromHours(5); // Pakistan has a fixed UTC+5

    // Sales = payments received on the local dates, excluding cancelled orders.
    public async Task<Report> GetAsync(DateOnly from, DateOnly to, CancellationToken ct)
    {
        var start = from.ToDateTime(TimeOnly.MinValue) - Local;
        var end = to.AddDays(1).ToDateTime(TimeOnly.MinValue) - Local;
        var orders = await db.Orders.AsNoTracking().Include(o => o.Items).Include(o => o.Payment).AsSplitQuery()
            .Where(o => o.Status != OrderStatus.Cancelled && o.Payment != null && o.Payment.At >= start && o.Payment.At < end)
            .ToListAsync(ct);
        var categories = await db.Products.AsNoTracking().Include(p => p.Category)
            .ToDictionaryAsync(p => p.Id, p => p.Category != null ? p.Category.Name : "Unknown", ct);
        var items = orders.SelectMany(o => o.Items).ToList();
        var sales = orders.Sum(o => o.Payment!.Amount);

        static List<Slice> Top(IEnumerable<(string Label, decimal Value)> rows) => rows.GroupBy(r => r.Label)
            .Select(g => new Slice(g.Key, g.Sum(r => r.Value))).OrderByDescending(s => s.Value).Take(10).ToList();

        return new Report(sales, orders.Count, orders.Count == 0 ? 0 : Math.Round(sales / orders.Count, 2),
            orders.GroupBy(o => DateOnly.FromDateTime(o.Payment!.At + Local)).OrderBy(g => g.Key)
                .Select(g => new Slice(g.Key.ToString("yyyy-MM-dd"), g.Sum(o => o.Payment!.Amount))).ToList(),
            Top(items.Select(i => (i.Name, (decimal)i.Quantity))),
            Top(items.Select(i => (categories.GetValueOrDefault(i.ProductId, "Unknown"), i.LineTotal))),
            Top(orders.Select(o => (o.Payment!.Method.ToString(), o.Payment.Amount))));
    }
}
