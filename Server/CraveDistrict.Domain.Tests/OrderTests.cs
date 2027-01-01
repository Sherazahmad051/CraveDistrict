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
}
