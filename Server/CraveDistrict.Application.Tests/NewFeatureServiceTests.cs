using CraveDistrict.Application.Common;
using CraveDistrict.Application.Features.Billing.Services;
using CraveDistrict.Application.Features.Customers.DTOs;
using CraveDistrict.Application.Features.Customers.Services;
using CraveDistrict.Application.Features.Discounts.DTOs;
using CraveDistrict.Application.Features.Discounts.Services;
using CraveDistrict.Application.Features.Settings.DTOs;
using CraveDistrict.Application.Features.Settings.Services;
using CraveDistrict.Domain.Entities.Discounts;
using CraveDistrict.Domain.Entities.Ordering;
using CraveDistrict.Domain.Entities.Payments;
using CraveDistrict.Domain.Enums;
using Xunit;

namespace CraveDistrict.Application.Tests;

public class SettingsServiceTests
{
    private static SettingsService Create(FakeRestaurantSettingRepository? repository = null, FakeUnitOfWork? unitOfWork = null) =>
        new(repository ?? new FakeRestaurantSettingRepository(), unitOfWork ?? new FakeUnitOfWork(),
            new RestaurantProfile("Crave District", "Street 1", "03001234567"), new PricingSettings(0.16m, 150));

    [Fact]
    public async Task Defaults_come_from_configuration_until_settings_are_saved()
    {
        var settings = await Create().GetAsync();

        Assert.Equal("Crave District", settings.Name);
        Assert.Equal(0.16m, settings.TaxRate);
        Assert.Equal(150, settings.DeliveryFee);
        Assert.Equal(80, settings.ReceiptWidthMm);
    }

    [Fact]
    public async Task Update_creates_the_settings_row_and_trims_text()
    {
        var repository = new FakeRestaurantSettingRepository();
        var unitOfWork = new FakeUnitOfWork();
        var service = Create(repository, unitOfWork);

        var saved = await service.UpdateAsync(new SettingsInput("  Crave District ", " Street 2 ", " 0300 ", 0.1m, 100, 58));

        Assert.Equal("Crave District", saved.Name);
        Assert.Equal("Street 2", saved.Address);
        Assert.Equal(58, saved.ReceiptWidthMm);
        Assert.NotNull(repository.Row);
        Assert.Equal(1, unitOfWork.Calls);
        Assert.Equal(0.1m, (await service.GetAsync()).TaxRate);
    }

    [Fact]
    public async Task Invalid_settings_are_rejected()
    {
        var service = Create();

        await Assert.ThrowsAsync<ArgumentException>(() => service.UpdateAsync(new SettingsInput(" ", "", "", 0, 0, 80)));
        await Assert.ThrowsAsync<ArgumentException>(() => service.UpdateAsync(new SettingsInput("Shop", "", "", 1.5m, 0, 80)));
        await Assert.ThrowsAsync<ArgumentException>(() => service.UpdateAsync(new SettingsInput("Shop", "", "", 0, -1, 80)));
    }
}

public class CustomerServiceTests
{
    private static (CustomerService Service, FakeCustomerRepository Repository) Create()
    {
        var repository = new FakeCustomerRepository();
        return (new CustomerService(repository, new FakeUnitOfWork()), repository);
    }

    [Fact]
    public async Task Add_trims_input_and_rejects_a_duplicate_phone()
    {
        var (service, repository) = Create();

        await service.AddAsync(new CustomerInput("  Ali  ", "03001234567"));
        await Assert.ThrowsAsync<ArgumentException>(() => service.AddAsync(new CustomerInput("Other", "03001234567")));

        var customer = Assert.Single(repository.Items);
        Assert.Equal("Ali", customer.Name);
        Assert.Null(customer.UserId);
    }

    [Fact]
    public async Task Update_and_remove_change_saved_customers()
    {
        var (service, repository) = Create();
        await service.AddAsync(new CustomerInput("Ali", "03001234567"));

        await service.UpdateAsync(1, new CustomerInput("Ali Khan", "03111234567", "user-1"));
        Assert.Equal("Ali Khan", (await service.CustomerAsync(1))!.Name);
        Assert.Equal("user-1", repository.Items[0].UserId);

        await service.RemoveAsync(1);
        Assert.Empty(repository.Items);
        Assert.Null(await service.CustomerAsync(1));
    }

    [Fact]
    public async Task Search_matches_name_or_phone()
    {
        var (service, _) = Create();
        await service.AddAsync(new CustomerInput("Ali", "03001234567"));
        await service.AddAsync(new CustomerInput("Sara", "03211234567"));

        Assert.Single(await service.CustomersAsync("sara"));
        Assert.Single(await service.CustomersAsync("0300"));
    }
}

public class DiscountServiceTests
{
    private static (DiscountService Service, FakeDiscountRepository Repository) Create()
    {
        var repository = new FakeDiscountRepository();
        return (new DiscountService(repository, new FakeUnitOfWork(), new FixedClock()), repository);
    }

    [Fact]
    public async Task Percentage_code_is_normalized_and_calculated_on_subtotal()
    {
        var (service, _) = Create();
        await service.AddAsync(new DiscountInput(" save10 ", DiscountType.Percentage, 10));

        var result = await service.ValidateAsync("save10", 1000);

        Assert.True(result.Valid);
        Assert.Equal("SAVE10", result.Code);
        Assert.Equal(100, result.DiscountAmount);
        Assert.Equal(900, result.NewTotal);
    }

    [Fact]
    public async Task Fixed_code_never_discounts_more_than_the_subtotal()
    {
        var (service, _) = Create();
        await service.AddAsync(new DiscountInput("FLAT500", DiscountType.FixedAmount, 500));

        var result = await service.ValidateAsync("FLAT500", 300);

        Assert.True(result.Valid);
        Assert.Equal(300, result.DiscountAmount);
        Assert.Equal(0, result.NewTotal);
    }

    [Fact]
    public async Task Invalid_codes_and_rules_return_clear_messages()
    {
        var (service, _) = Create();
        await service.AddAsync(new DiscountInput("MIN1000", DiscountType.FixedAmount, 100, MinOrder: 1000));
        await service.AddAsync(new DiscountInput("OLD", DiscountType.Percentage, 5, ValidFrom: new DateTime(2025, 1, 1, 0, 0, 0, DateTimeKind.Utc), ValidTo: new DateTime(2025, 12, 31, 0, 0, 0, DateTimeKind.Utc)));

        var missing = await service.ValidateAsync("NOPE", 500);
        var belowMin = await service.ValidateAsync("MIN1000", 500);
        var expired = await service.ValidateAsync("OLD", 500);

        Assert.False(missing.Valid);
        Assert.Contains("not found", missing.Message);
        Assert.False(belowMin.Valid);
        Assert.Contains("minimum order", belowMin.Message);
        Assert.False(expired.Valid);
        Assert.Contains("expired", expired.Message);
    }

    [Fact]
    public async Task Duplicate_codes_and_bad_percentages_are_rejected()
    {
        var (service, _) = Create();
        await service.AddAsync(new DiscountInput("SAVE10", DiscountType.Percentage, 10));

        await Assert.ThrowsAsync<ArgumentException>(() => service.AddAsync(new DiscountInput("save10", DiscountType.Percentage, 5)));
        await Assert.ThrowsAsync<ArgumentException>(() => service.AddAsync(new DiscountInput("BAD", DiscountType.Percentage, 150)));
    }
}

public class BillingServiceTests
{
    [Fact]
    public async Task Bill_includes_restaurant_and_payment_state()
    {
        var orders = new FakeOrderRepository();
        var order = new Order
        {
            Id = 1, Number = "CD-260102-AAAA", IdempotencyKey = "key-000000000001", TrackingToken = "token",
            CustomerName = "Ali", Phone = "03001234567", Type = OrderType.Takeaway,
            Subtotal = 450, Tax = 0, DeliveryFee = 0, Total = 450,
            Items = [new OrderItem { Name = "Zinger Burger", Variant = "Regular", Addons = "", Quantity = 1, UnitPrice = 450, LineTotal = 450 }]
        };
        order.Pay(PaymentMethod.Cash, 500, "cashier-1");
        orders.Orders.Add(order);
        var service = new BillingService(orders, new FakeSettingsService());

        var bill = await service.BillAsync(order.Number);

        Assert.NotNull(bill);
        Assert.Equal("Crave District", bill.Restaurant);
        Assert.True(bill.Paid);
        Assert.Equal("Cash", bill.PaymentMethod);
        Assert.Equal(50, bill.Change);
        Assert.Single(bill.Items);
        Assert.Null(await service.BillAsync("CD-NOPE"));
    }

    [Fact]
    public async Task Bill_includes_the_applied_discount()
    {
        var orders = new FakeOrderRepository();
        var order = new Order
        {
            Id = 2, Number = "CD-260102-BBBB", IdempotencyKey = "key-000000000002", TrackingToken = "token-2",
            CustomerName = "Sara", Phone = "03001234567", Type = OrderType.Takeaway,
            Subtotal = 500, Tax = 0, DeliveryFee = 0, Total = 500,
            Items = [new OrderItem { Name = "Zinger Burger", Variant = "Regular", Addons = "", Quantity = 1, UnitPrice = 500, LineTotal = 500 }]
        };
        order.ApplyDiscount("SAVE50", 50);
        order.Pay(PaymentMethod.Cash, 500, "cashier-1");
        orders.Orders.Add(order);
        var service = new BillingService(orders, new FakeSettingsService());

        var bill = await service.BillAsync(order.Number);

        Assert.Equal("SAVE50", bill!.DiscountCode);
        Assert.Equal(50, bill.DiscountAmount);
        Assert.Equal(450, bill.Total);
        Assert.Equal(50, bill.Change);
    }
}
