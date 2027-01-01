using CraveDistrict.Domain.Entities.Ordering;
using CraveDistrict.Domain.Enums;
using Xunit;

namespace CraveDistrict.Domain.Tests;

public class OrderTests
{
    private static Order New() => new() { Number = "1", IdempotencyKey = "k", TrackingToken = "t", CustomerName = "A", Phone = "03000000000" };

    [Fact]
    public void Status_cannot_skip_a_step() =>
        Assert.Throws<InvalidOperationException>(() => New().MoveTo(OrderStatus.Ready, "u"));

    [Fact]
    public void Status_change_is_recorded()
    {
        var order = New();
        order.MoveTo(OrderStatus.Confirmed, "u");

        var entry = Assert.Single(order.History);
        Assert.Equal(OrderStatus.Pending, entry.From);
        Assert.Equal(OrderStatus.Confirmed, entry.To);
        Assert.Equal("u", entry.UserId);
    }

    [Fact]
    public void Cancelled_order_cannot_move_again()
    {
        var order = New();
        order.MoveTo(OrderStatus.Cancelled, "u");

        Assert.Throws<InvalidOperationException>(() => order.MoveTo(OrderStatus.Confirmed, "u"));
    }

    [Fact]
    public void Discount_reduces_the_total_by_its_amount()
    {
        var order = New();
        order.Subtotal = 1000;
        order.Tax = 100;
        order.DeliveryFee = 50;
        order.Total = 1150;

        order.ApplyDiscount("SAVE100", 100);

        Assert.Equal("SAVE100", order.DiscountCode);
        Assert.Equal(100, order.DiscountAmount);
        Assert.Equal(1050, order.Total);
    }

    [Fact]
    public void Discount_must_be_within_the_subtotal_and_only_once()
    {
        var order = New();
        order.Subtotal = 500;

        Assert.Throws<ArgumentOutOfRangeException>(() => order.ApplyDiscount("BIG", 501));
        Assert.Throws<ArgumentException>(() => order.ApplyDiscount(" ", 10));

        order.ApplyDiscount("SAVE10", 10);
        Assert.Throws<InvalidOperationException>(() => order.ApplyDiscount("SAVE10", 5));
    }
}
