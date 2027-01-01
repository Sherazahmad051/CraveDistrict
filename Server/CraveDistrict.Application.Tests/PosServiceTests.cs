using CraveDistrict.Application.Features.Discounts.Services;
using CraveDistrict.Application.Features.Orders.DTOs;
using CraveDistrict.Application.Features.Orders.Services;
using CraveDistrict.Application.Features.Payments.DTOs;
using CraveDistrict.Application.Features.POS.DTOs;
using CraveDistrict.Application.Features.POS.Services;
using CraveDistrict.Domain.Entities.Catalog;
using CraveDistrict.Domain.Entities.Discounts;
using CraveDistrict.Domain.Enums;
using Xunit;

namespace CraveDistrict.Application.Tests;

public class PosServiceTests
{
    private static PosService Create(FakeOrderRepository? repository = null, FakeDiscountRepository? discounts = null)
    {
        repository ??= new FakeOrderRepository();
        var orders = new OrderService(repository, new FakeProductRepository { Products = [Burger()] },
            new DiscountService(discounts ?? new FakeDiscountRepository(), new FakeUnitOfWork(), new FixedClock()),
            new FakeSettingsService(), new FixedClock());
        return new PosService(orders, repository, new FakeCurrentUser());
    }

    private static Product Burger() => new()
    {
        Id = 1, Name = "Zinger Burger", Slug = "zinger-burger", Sku = "BRG-001",
        Variants = [new() { Id = 10, Name = "Regular", Price = 450 }]
    };

    private static PosOrder Takeaway => new(OrderType.Takeaway, null, [new OrderLine(1, 10, [], 1)]);

    [Fact]
    public async Task Dine_in_needs_a_table_number()
    {
        var service = Create();
        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.CreateAsync(new PosOrder(OrderType.DineIn, null, [new OrderLine(1, 10, [], 1)]), "idempotency-key-0001", default));
    }

    [Fact]
    public async Task Delivery_is_not_supported_at_the_counter()
    {
        var service = Create();
        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.CreateAsync(new PosOrder(OrderType.Delivery, null, [new OrderLine(1, 10, [], 1)]), "idempotency-key-0001", default));
    }

    [Fact]
    public async Task Takeaway_order_can_be_paid_with_cash()
    {
        var service = Create();
        var created = await service.CreateAsync(new PosOrder(OrderType.Takeaway, null, [new OrderLine(1, 10, [], 2)]), "idempotency-key-0001", default);
        Assert.Equal(900, created.Total);

        var payment = await service.PayAsync(created.Number, new PayRequest(PaymentMethod.Cash, 1000), default);
        Assert.Equal(100, payment!.Change);
    }

    [Fact]
    public async Task Paying_twice_returns_the_first_change()
    {
        var service = Create();
        var created = await service.CreateAsync(Takeaway, "idempotency-key-0001", default);
        await service.PayAsync(created.Number, new PayRequest(PaymentMethod.Cash, 500), default);

        var again = await service.PayAsync(created.Number, new PayRequest(PaymentMethod.Cash, 1000), default);
        Assert.Equal(50, again!.Change);
    }

    [Fact]
    public async Task Paying_an_unknown_order_returns_null()
    {
        var service = Create();
        Assert.Null(await service.PayAsync("CD-NOPE", new PayRequest(PaymentMethod.Cash, 500), default));
    }

    [Fact]
    public async Task Counter_order_applies_a_discount_code()
    {
        var discounts = new FakeDiscountRepository();
        discounts.Add(new Discount { Code = "POS10", Type = DiscountType.Percentage, Value = 10 });
        var service = Create(discounts: discounts);

        var created = await service.CreateAsync(
            new PosOrder(OrderType.Takeaway, null, [new OrderLine(1, 10, [], 1)], "pos10"), "idempotency-key-0002", default);

        Assert.Equal(450, created.Subtotal);
        Assert.Equal("POS10", created.DiscountCode);
        Assert.Equal(45, created.DiscountAmount);
        Assert.Equal(405, created.Total);
        Assert.Equal(1, Assert.Single(discounts.Items).TimesUsed);
    }
}
