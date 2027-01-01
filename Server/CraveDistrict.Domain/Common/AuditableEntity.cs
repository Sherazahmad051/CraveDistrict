namespace CraveDistrict.Domain.Common;

/// <summary>
/// Base type for entities that keep creation and modification timestamps.
/// Timestamps are UTC.
/// </summary>
public abstract class AuditableEntity : BaseEntity
{
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
}
