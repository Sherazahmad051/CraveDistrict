using CraveDistrict.Application.Features.Discounts.Services;
using CraveDistrict.Application.Features.Orders.DTOs;
using CraveDistrict.Application.Features.Orders.Services;
using CraveDistrict.Domain.Entities.Catalog;
using CraveDistrict.Domain.Entities.Discounts;
using CraveDistrict.Domain.Enums;
using Xunit;

namespace CraveDistrict.Application.Tests;

public class OrderServiceTests
{
    private static OrderService Create(decimal taxRate, decimal deliveryFee, FakeOrderRepository? repository = null,
        FakeDiscountRepository? discounts = null) =>
        new(repository ?? new FakeOrderRepository(), new FakeProductRepository { Products = [Burger()] },
            new DiscountService(discounts ?? new FakeDiscountRepository(), new FakeUnitOfWork(), new FixedClock()),
            new FakeSettingsService(taxRate, deliveryFee), new FixedClock());

    private static FakeDiscountRepository Discounts(params Discount[] items)
    {
        var repository = new FakeDiscountRepository();
        foreach (var item in items) repository.Add(item);
        return repository;
    }

    private static Product Burger() => new()
    {
        Id = 1, Name = "Zinger Burger", Slug = "zinger-burger", Sku = "BRG-001",
        Variants = [new() { Id = 10, Name = "Regular", Price = 450 }, new() { Id = 11, Name = "Large", Price = 550 }],
        Addons = [new() { Id = 100, Name = "Extra Cheese", Price = 80 }]
    };

    private static PlaceOrder Takeaway(params OrderLine[] lines) =>
        new("Ali", "03001234567", OrderType.Takeaway, null, null, lines);

    private static PlaceOrder TakeawayWithCode(string code, params OrderLine[] lines) =>
        new("Ali", "03001234567", OrderType.Takeaway, null, null, lines, code);

    [Fact]
    public async Task Total_is_calculated_from_server_prices()
    {
        var service = Create(taxRate: 0.1m, deliveryFee: 100);

        var order = await service.PlaceAsync(Takeaway(new OrderLine(1, 11, [100], 2)), "idempotency-key-0001", default);

        Assert.Equal(1260, order.Subtotal); // (550 + 80) * 2
        Assert.Equal(0, order.DiscountAmount);
        Assert.Null(order.DiscountCode);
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

    [Fact]
    public async Task Percentage_discount_is_taken_off_the_subtotal_before_tax()
    {
        var discounts = Discounts(new Discount { Code = "SAVE10", Type = DiscountType.Percentage, Value = 10 });
        var service = Create(taxRate: 0.1m, deliveryFee: 100, discounts: discounts);

        var order = await service.PlaceAsync(TakeawayWithCode(" save10 ", new OrderLine(1, 11, [100], 2)), "idempotency-key-0006", default);

        Assert.Equal(1260, order.Subtotal);
        Assert.Equal("SAVE10", order.DiscountCode);
        Assert.Equal(126, order.DiscountAmount);
        Assert.Equal(113.4m, order.Tax); // 10% of 1134
        Assert.Equal(1247.4m, order.Total); // 1134 + 113.40
        Assert.Equal(1, Assert.Single(discounts.Items).TimesUsed);
    }

    [Fact]
    public async Task Fixed_discount_keeps_the_delivery_fee()
    {
        var discounts = Discounts(new Discount { Code = "FLAT100", Type = DiscountType.FixedAmount, Value = 100 });
        var service = Create(taxRate: 0, deliveryFee: 150, discounts: discounts);

        var order = await service.PlaceAsync(
            new PlaceOrder("Ali", "03001234567", OrderType.Delivery, "Street 1", null, [new OrderLine(1, 10, [], 1)], "flat100"),
            "idempotency-key-0007", default);

        Assert.Equal(450, order.Subtotal);
        Assert.Equal("FLAT100", order.DiscountCode);
        Assert.Equal(100, order.DiscountAmount);
        Assert.Equal(150, order.DeliveryFee);
        Assert.Equal(500, order.Total); // 450 - 100 + 150
        Assert.Equal(1, Assert.Single(discounts.Items).TimesUsed);
    }

    [Fact]
    public async Task Invalid_promo_code_is_rejected_without_saving_an_order()
    {
        var repository = new FakeOrderRepository();
        var discounts = Discounts(new Discount { Code = "SAVE10", Type = DiscountType.Percentage, Value = 10 });
        var service = Create(taxRate: 0, deliveryFee: 0, repository, discounts);

        var error = await Assert.ThrowsAsync<ArgumentException>(() =>
            service.PlaceAsync(TakeawayWithCode("NOPE", new OrderLine(1, 10, [], 1)), "idempotency-key-0008", default));

        Assert.Contains("not found", error.Message);
        Assert.Empty(repository.Orders);
        Assert.Equal(0, Assert.Single(discounts.Items).TimesUsed);
    }

    [Fact]
    public async Task Promo_code_at_its_usage_limit_is_rejected()
    {
        var repository = new FakeOrderRepository();
        var discounts = Discounts(new Discount { Code = "ONCE", Type = DiscountType.FixedAmount, Value = 50, UsageLimit = 1, TimesUsed = 1 });
        var service = Create(taxRate: 0, deliveryFee: 0, repository, discounts);

        var error = await Assert.ThrowsAsync<ArgumentException>(() =>
            service.PlaceAsync(TakeawayWithCode("ONCE", new OrderLine(1, 10, [], 1)), "idempotency-key-0009", default));

        Assert.Contains("usage limit", error.Message);
        Assert.Empty(repository.Orders);
    }

    [Fact]
    public async Task Quote_applies_the_same_pricing_as_an_order_without_saving_or_redeeming()
    {
        var repository = new FakeOrderRepository();
        var discounts = Discounts(new Discount { Code = "SAVE10", Type = DiscountType.Percentage, Value = 10, UsageLimit = 5 });
        var service = Create(taxRate: 0.1m, deliveryFee: 150, repository, discounts);
        var request = new QuoteOrder(OrderType.Delivery, [new OrderLine(1, 11, [100], 2)], " save10 ");

        var quote = await service.QuoteAsync(request, default);
        var order = await service.PlaceAsync(
            new PlaceOrder("Ali", "03001234567", OrderType.Delivery, "Street 1", null, [new OrderLine(1, 11, [100], 2)], " save10 "),
            "idempotency-key-0011", default);

        Assert.Equal(1260, quote.Subtotal);
        Assert.Equal("SAVE10", quote.DiscountCode);
        Assert.Equal(126, quote.DiscountAmount);
        Assert.Equal(113.4m, quote.Tax);
        Assert.Equal(150, quote.DeliveryFee);
        Assert.Equal(1397.4m, quote.Total); // 1260 - 126 + 113.40 + 150
        Assert.Equal(order.Subtotal, quote.Subtotal);
        Assert.Equal(order.DiscountAmount, quote.DiscountAmount);
        Assert.Equal(order.Tax, quote.Tax);
        Assert.Equal(order.DeliveryFee, quote.DeliveryFee);
        Assert.Equal(order.Total, quote.Total);
        // Quoting never saves an order or consumes the promo code.
        Assert.Single(repository.Orders);
        Assert.Equal(1, Assert.Single(discounts.Items).TimesUsed);
    }

    [Fact]
    public async Task Takeaway_quote_has_no_delivery_fee_and_rejects_unknown_promo_codes()
    {
        var service = Create(taxRate: 0, deliveryFee: 150);

        var quote = await service.QuoteAsync(new QuoteOrder(OrderType.Takeaway, [new OrderLine(1, 10, [], 1)]), default);
        Assert.Equal(450, quote.Subtotal);
        Assert.Equal(0, quote.DeliveryFee);
        Assert.Equal(0, quote.DiscountAmount);
        Assert.Equal(450, quote.Total);
        Assert.Null(quote.DiscountCode);

        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.QuoteAsync(new QuoteOrder(OrderType.Takeaway, [new OrderLine(1, 10, [], 1)], "NOPE"), default));
        await Assert.ThrowsAsync<ArgumentException>(() =>
            service.QuoteAsync(new QuoteOrder(OrderType.Takeaway, [new OrderLine(1, 10, [], 0)]), default));
    }

    [Fact]
    public async Task Repeating_the_idempotency_key_counts_a_discount_only_once()
    {
        var repository = new FakeOrderRepository();
        var discounts = Discounts(new Discount { Code = "SAVE10", Type = DiscountType.Percentage, Value = 10, UsageLimit = 5 });
        var service = Create(taxRate: 0, deliveryFee: 0, repository, discounts);
        var request = TakeawayWithCode("SAVE10", new OrderLine(1, 10, [], 1));

        var first = await service.PlaceAsync(request, "idempotency-key-0010", default);
        var second = await service.PlaceAsync(request, "idempotency-key-0010", default);

        Assert.Same(first, second);
        Assert.Equal(45, first.DiscountAmount);
        Assert.Equal(405, first.Total);
        Assert.Single(repository.Orders);
        Assert.Equal(1, Assert.Single(discounts.Items).TimesUsed);
    }
}
