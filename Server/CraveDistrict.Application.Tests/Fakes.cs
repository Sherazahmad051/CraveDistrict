using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Application.Common.Interfaces;
using CraveDistrict.Application.Features.Settings.DTOs;
using CraveDistrict.Application.Features.Settings.Interfaces;
using CraveDistrict.Domain.Entities.Catalog;
using CraveDistrict.Domain.Entities.Customers;
using CraveDistrict.Domain.Entities.Discounts;
using CraveDistrict.Domain.Entities.Ordering;
using CraveDistrict.Domain.Entities.Settings;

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

internal sealed class FakeSettingsService(decimal taxRate = 0, decimal deliveryFee = 0) : ISettingsService
{
    public SettingsDto Current { get; set; } = new("Crave District", "", "", taxRate, deliveryFee, 80);

    public Task<SettingsDto> GetAsync(CancellationToken ct = default) => Task.FromResult(Current);

    public Task<SettingsDto> UpdateAsync(SettingsInput input, CancellationToken ct = default)
    {
        Current = new SettingsDto(input.Name, input.Address ?? "", input.Phone ?? "", input.TaxRate, input.DeliveryFee, input.ReceiptWidthMm);
        return Task.FromResult(Current);
    }
}

internal sealed class FakeRestaurantSettingRepository : IRestaurantSettingRepository
{
    public RestaurantSetting? Row { get; set; }

    public Task<RestaurantSetting?> GetAsync(CancellationToken ct = default) => Task.FromResult(Row);

    public void Add(RestaurantSetting setting) => Row = setting;
}

internal sealed class FakeCustomerRepository : ICustomerRepository
{
    public List<Customer> Items { get; } = [];
    private int _nextId = 1;

    public Task<IReadOnlyList<Customer>> ListAsync(string? search, CancellationToken ct = default)
    {
        var query = Items.AsEnumerable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(c =>
                c.Name.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                c.Phone.Contains(term, StringComparison.OrdinalIgnoreCase));
        }
        return Task.FromResult<IReadOnlyList<Customer>>(query.OrderBy(c => c.Name).ThenBy(c => c.Id).ToList());
    }

    public Task<Customer?> GetByIdAsync(int id, CancellationToken ct = default) =>
        Task.FromResult(Items.FirstOrDefault(c => c.Id == id));

    public Task<Customer?> GetByPhoneAsync(string phone, CancellationToken ct = default) =>
        Task.FromResult(Items.FirstOrDefault(c => c.Phone == phone));

    public void Add(Customer customer)
    {
        customer.Id = _nextId++;
        Items.Add(customer);
    }

    public void Remove(Customer customer) => Items.Remove(customer);
}

internal sealed class FakeDiscountRepository : IDiscountRepository
{
    public List<Discount> Items { get; } = [];
    private int _nextId = 1;

    public Task<IReadOnlyList<Discount>> ListAsync(CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyList<Discount>>(Items.OrderByDescending(d => d.Id).ToList());

    public Task<Discount?> GetByIdAsync(int id, CancellationToken ct = default) =>
        Task.FromResult(Items.FirstOrDefault(d => d.Id == id));

    public Task<Discount?> GetByCodeAsync(string code, CancellationToken ct = default) =>
        Task.FromResult(Items.FirstOrDefault(d => d.Code == code));

    public void Add(Discount discount)
    {
        discount.Id = _nextId++;
        Items.Add(discount);
    }

    public void Remove(Discount discount) => Items.Remove(discount);
}

internal sealed class FakeUnitOfWork : IUnitOfWork
{
    public int Calls { get; private set; }

    public Task<int> SaveChangesAsync(CancellationToken ct = default)
    {
        Calls++;
        return Task.FromResult(1);
    }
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
