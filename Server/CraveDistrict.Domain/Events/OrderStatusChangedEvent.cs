using CraveDistrict.Domain.Common;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Domain.Events;

public sealed record OrderStatusChangedEvent(int OrderId, OrderStatus From, OrderStatus To) : IDomainEvent
{
    public DateTime OccurredAt { get; init; } = DateTime.UtcNow;
}
