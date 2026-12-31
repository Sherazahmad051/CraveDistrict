using CraveDistrict.Domain.Entities.Ordering;
using CraveDistrict.Domain.Enums;
using Xunit;

namespace CraveDistrict.Domain.Tests;

public class PaymentTests
{
    private static Order New() => new() { Number = "1", IdempotencyKey = "k", TrackingToken = "t", CustomerName = "A", Phone = "", Total = 450 };

    [Fact]
    public void Cash_payment_gives_change()
    {
        var order = New();
        order.Pay(PaymentMethod.Cash, 500, "u");
        Assert.Equal(50, order.Payment!.Change);
        Assert.Equal(OrderStatus.Confirmed, order.Status);
    }

    [Fact]
    public void Card_payment_is_taken_for_the_exact_total()
    {
        var order = New();
        order.Pay(PaymentMethod.Card, 0, "u");
        Assert.Equal(0, order.Payment!.Change);
        Assert.Equal(450, order.Payment.Tendered);
    }

    [Fact]
    public void Underpayment_is_rejected() =>
        Assert.Throws<InvalidOperationException>(() => New().Pay(PaymentMethod.Cash, 400, "u"));

    [Fact]
    public void Order_cannot_be_paid_twice()
    {
        var order = New();
        order.Pay(PaymentMethod.Cash, 500, "u");
        Assert.Throws<InvalidOperationException>(() => order.Pay(PaymentMethod.Cash, 500, "u"));
    }
}
