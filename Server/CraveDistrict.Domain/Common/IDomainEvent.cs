namespace CraveDistrict.Domain.Common;

/// <summary>Marker for something that happened in the domain and other parts may react to.</summary>
public interface IDomainEvent
{
    DateTime OccurredAt { get; }
}
