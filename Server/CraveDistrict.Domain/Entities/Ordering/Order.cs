using CraveDistrict.Domain.Common;
using CraveDistrict.Domain.Entities.Payments;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Domain.Entities.Ordering;

public class Order : BaseEntity
{
    public required string Number { get; set; }
    public required string IdempotencyKey { get; set; }
    public required string TrackingToken { get; set; }
    public OrderType Type { get; set; }
    public OrderStatus Status { get; private set; } = OrderStatus.Pending;
    public required string CustomerName { get; set; }
    public required string Phone { get; set; }
    public string? Address { get; set; }
    public string? TableNumber { get; set; }
    public decimal Subtotal { get; set; }
    public string? DiscountCode { get; private set; }
    public decimal DiscountAmount { get; private set; }
    public decimal Tax { get; set; }
    public decimal DeliveryFee { get; set; }
    public decimal Total { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public byte[] RowVersion { get; set; } = [];
    public List<OrderItem> Items { get; set; } = [];
    public List<OrderStatusHistory> History { get; set; } = [];
    public Payment? Payment { get; private set; }

    /// <summary>Snapshots the promo code used for this order and reduces the total by the discount.</summary>
    public void ApplyDiscount(string code, decimal amount)
    {
        if (string.IsNullOrWhiteSpace(code)) throw new ArgumentException("A discount needs a promo code.", nameof(code));
        if (DiscountAmount > 0) throw new InvalidOperationException("A discount has already been applied to this order.");
        if (amount <= 0 || amount > Subtotal) throw new ArgumentOutOfRangeException(nameof(amount), "The discount must be between zero and the subtotal.");
        DiscountCode = code;
        DiscountAmount = amount;
        Total = Subtotal - amount + Tax + DeliveryFee;
    }

    public void MoveTo(OrderStatus next, string userId)
    {
        var allowed = next == OrderStatus.Cancelled
            ? Status is OrderStatus.Pending or OrderStatus.Confirmed or OrderStatus.Preparing
            : Status != OrderStatus.Cancelled && (int)next == (int)Status + 1;
        if (!allowed) throw new InvalidOperationException($"Cannot change {Status} to {next}.");
        History.Add(new OrderStatusHistory { From = Status, To = next, UserId = userId, At = DateTime.UtcNow });
        Status = next;
    }

    public void Pay(PaymentMethod method, decimal tendered, string userId)
    {
        if (Status == OrderStatus.Cancelled || Payment is not null)
            throw new InvalidOperationException("This order cannot be paid.");
        if (!Enum.IsDefined(method)) throw new InvalidOperationException("Unknown payment method.");
        var received = method == PaymentMethod.Card ? Total : tendered;
        if (received < Total) throw new InvalidOperationException("Amount received is less than the total.");
        Payment = new Payment { Method = method, Amount = Total, Tendered = received, Change = received - Total, UserId = userId };
        if (Status == OrderStatus.Pending) MoveTo(OrderStatus.Confirmed, userId);
    }
}
