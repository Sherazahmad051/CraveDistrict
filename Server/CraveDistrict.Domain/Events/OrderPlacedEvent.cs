using CraveDistrict.Domain.Common;

namespace CraveDistrict.Domain.Events;

public sealed record OrderPlacedEvent(int OrderId, string Number, decimal Total) : IDomainEvent
{
    public DateTime OccurredAt { get; init; } = DateTime.UtcNow;
}
