using CraveDistrict.Application.Common;
using CraveDistrict.Application.Features.Orders.DTOs;
using CraveDistrict.Application.Features.Orders.Services;
using CraveDistrict.Domain.Entities.Catalog;
using CraveDistrict.Domain.Enums;
using Xunit;

namespace CraveDistrict.Application.Tests;

public class OrderServiceTests
{
    private static OrderService Create(decimal taxRate, decimal deliveryFee, FakeOrderRepository? repository = null) =>
        new(repository ?? new FakeOrderRepository(), new FakeProductRepository { Products = [Burger()] },
            new PricingSettings(taxRate, deliveryFee), new FixedClock());

    private static Product Burger() => new()
    {
        Id = 1, Name = "Zinger Burger", Slug = "zinger-burger", Sku = "BRG-001",
        Variants = [new() { Id = 10, Name = "Regular", Price = 450 }, new() { Id = 11, Name = "Large", Price = 550 }],
        Addons = [new() { Id = 100, Name = "Extra Cheese", Price = 80 }]
    };

    private static PlaceOrder Takeaway(params OrderLine[] lines) =>
        new("Ali", "03001234567", OrderType.Takeaway, null, null, lines);

    [Fact]
    public async Task Total_is_calculated_from_server_prices()
    {
        var service = Create(taxRate: 0.1m, deliveryFee: 100);

        var order = await service.PlaceAsync(Takeaway(new OrderLine(1, 11, [100], 2)), "idempotency-key-0001", default);

        Assert.Equal(1260, order.Subtotal); // (550 + 80) * 2
        Assert.Equal(126, order.Tax);
        Assert.Equal(0, order.DeliveryFee);
        Assert.Equal(1386, order.Total);
    }

    [Fact]
    public async Task Delivery_adds_the_delivery_fee()
    {
        var service = Create(taxRate: 0, deliveryFee: 150);

        var order = await service.PlaceAsync(
            new PlaceOrder("Ali", "03001234567", OrderType.Delivery, "Street 1", null, [new OrderLine(1, 10, [], 1)]),
            "idempotency-key-0002", default);

        Assert.Equal(150, order.DeliveryFee);
        Assert.Equal(600, order.Total);
    }

    [Fact]
    public async Task Repeating_the_idempotency_key_returns_the_same_order()
    {
        var repository = new FakeOrderRepository();
        var service = Create(0, 0, repository);
        var request = Takeaway(new OrderLine(1, 10, [], 1));

        var first = await service.PlaceAsync(request, "idempotency-key-0003", default);
        var second = await service.PlaceAsync(request, "idempotency-key-0003", default);

        Assert.Same(first, second);
        Assert.Single(repository.Orders);
    }

    [Fact]
    public async Task Unknown_addon_is_rejected()
    {
        var service = Create(taxRate: 0, deliveryFee: 0);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.PlaceAsync(Takeaway(new OrderLine(1, 10, [999], 1)), "idempotency-key-0004", default));
    }

    [Fact]
    public async Task Delivery_requires_an_address()
    {
        var service = Create(taxRate: 0, deliveryFee: 0);

        await Assert.ThrowsAsync<ArgumentException>(() => service.PlaceAsync(
            new PlaceOrder("Ali", "03001234567", OrderType.Delivery, null, null, [new OrderLine(1, 10, [], 1)]),
            "idempotency-key-0005", default));
    }
}
