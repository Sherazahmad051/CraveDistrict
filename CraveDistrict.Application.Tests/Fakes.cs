using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Application.Common.Interfaces;
using CraveDistrict.Domain.Entities.Catalog;
using CraveDistrict.Domain.Entities.Ordering;

namespace CraveDistrict.Application.Tests;

internal sealed class FakeOrderRepository : IOrderRepository
{
    public List<Order> Orders { get; } = [];

    public Task<Order?> FindByKeyAsync(string key, CancellationToken ct = default) =>
        Task.FromResult(Orders.FirstOrDefault(o => o.IdempotencyKey == key));

    public Task<Order?> FindByNumberAsync(string number, CancellationToken ct = default) =>
        Task.FromResult(Orders.FirstOrDefault(o => o.Number == number));

    public Task<IReadOnlyList<Order>> ListAsync(int page, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<Order>>(Orders);

    public Task<bool> TryAddAsync(Order order, CancellationToken ct = default)
    {
        if (Orders.Any(o => o.IdempotencyKey == order.IdempotencyKey)) return Task.FromResult(false);
        Orders.Add(order);
        return Task.FromResult(true);
    }

    public Task SaveAsync(CancellationToken ct = default) => Task.CompletedTask;
}

internal sealed class FakeProductRepository : IProductRepository
{
    public List<Product> Products { get; init; } = [];

    public Task<IReadOnlyList<Product>> GetPageAsync(string? category, string? search, int page, int pageSize, CancellationToken ct = default)
    {
        var query = Products.Where(p => p.IsActive);
        if (!string.IsNullOrWhiteSpace(category)) query = query.Where(p => p.Category?.Slug == category);
        if (!string.IsNullOrWhiteSpace(search)) query = query.Where(p => p.Name.Contains(search));
        return Task.FromResult<IReadOnlyList<Product>>(query.OrderBy(p => p.Name).Skip((page - 1) * pageSize).Take(pageSize).ToList());
    }

    public Task<Product?> GetBySlugAsync(string slug, CancellationToken ct = default) =>
        Task.FromResult(Products.FirstOrDefault(p => p.IsActive && p.Slug == slug));

    public Task<Product?> GetByIdWithVariantsAsync(int id, CancellationToken ct = default) =>
        Task.FromResult(Products.FirstOrDefault(p => p.Id == id));

    public Task<IReadOnlyList<Product>> GetActiveWithDetailsAsync(int[] ids, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<Product>>(Products.Where(p => p.IsActive && ids.Contains(p.Id)).ToList());
}

internal sealed class FixedClock : IDateTimeService
{
    public DateTime UtcNow => new(2026, 1, 2, 3, 4, 5, DateTimeKind.Utc);
}

internal sealed class FakeCurrentUser : ICurrentUserService
{
    public string UserId => "cashier-1";
    public bool IsInRole(string role) => false;
}
