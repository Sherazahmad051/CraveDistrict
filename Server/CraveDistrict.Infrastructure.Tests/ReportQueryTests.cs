using CraveDistrict.Domain.Entities.Catalog;
using CraveDistrict.Domain.Entities.Ordering;
using CraveDistrict.Domain.Enums;
using CraveDistrict.Infrastructure.Persistence.Context;
using CraveDistrict.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace CraveDistrict.Infrastructure.Tests;

public class ReportQueryTests
{
    private static ApplicationDbContext NewContext() =>
        new(new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase($"reports-{Guid.NewGuid()}").Options);

    private static Order NewOrder(string number, string key) => new()
    {
        Number = number, IdempotencyKey = key, TrackingToken = "token", CustomerName = "Walk-in", Phone = "03000000000"
    };

    [Fact]
    public async Task Report_sums_paid_orders_and_excludes_cancelled_ones()
    {
        await using var db = NewContext();
        var burgers = new Category { Name = "Burgers", Slug = "burgers", SortOrder = 1 };
        var product = new Product { Name = "Zinger Burger", Slug = "zinger-burger", Sku = "BRG-001", Category = burgers };
        db.AddRange(burgers, product);
        await db.SaveChangesAsync();

        var paid = NewOrder("CD-1", "key-0000000000000001");
        paid.Items.Add(new OrderItem { ProductId = product.Id, Name = "Zinger Burger", Variant = "Regular", UnitPrice = 450, Quantity = 2, LineTotal = 900 });
        paid.Subtotal = 900;
        paid.Total = 900;
        paid.Pay(PaymentMethod.Cash, 1000, "cashier-1");

        var cancelled = NewOrder("CD-2", "key-0000000000000002");
        cancelled.Items.Add(new OrderItem { ProductId = product.Id, Name = "Zinger Burger", Variant = "Regular", UnitPrice = 450, Quantity = 1, LineTotal = 450 });
        cancelled.Subtotal = 450;
        cancelled.Total = 450;
        cancelled.Pay(PaymentMethod.Card, 450, "cashier-1");
        cancelled.MoveTo(OrderStatus.Cancelled, "manager-1");

        db.Orders.AddRange(paid, cancelled);
        await db.SaveChangesAsync();

        var day = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5));
        var report = await new ReportQuery(db).GetAsync(day, day, default);

        Assert.Equal(900, report.Sales);
        Assert.Equal(1, report.Orders);
        Assert.Equal(900, report.AverageOrder);
        Assert.Equal(day.ToString("yyyy-MM-dd"), Assert.Single(report.Daily).Label);
        Assert.Equal("Zinger Burger", Assert.Single(report.Products).Label);
        Assert.Equal(2, Assert.Single(report.Products).Value);
        Assert.Equal("Burgers", Assert.Single(report.Categories).Label);
        Assert.Equal(900, Assert.Single(report.Categories).Value);
        Assert.Equal("Cash", Assert.Single(report.Payments).Label);
    }

    [Fact]
    public async Task Empty_day_returns_zeroes()
    {
        await using var db = NewContext();
        var day = new DateOnly(2030, 1, 1);

        var report = await new ReportQuery(db).GetAsync(day, day, default);

        Assert.Equal(0, report.Sales);
        Assert.Equal(0, report.Orders);
        Assert.Equal(0, report.AverageOrder);
        Assert.Empty(report.Daily);
    }
}
