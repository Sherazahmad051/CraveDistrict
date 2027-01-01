using CraveDistrict.Domain.Common;

namespace CraveDistrict.Domain.Entities.Ordering;

/// <summary>Snapshot of a chosen modifier. Reserved for the modifier-group rollout.</summary>
public class OrderItemModifier : BaseEntity
{
    public int OrderItemId { get; set; }
    public required string NameSnapshot { get; set; }
    public decimal PriceSnapshot { get; set; }
    public int Quantity { get; set; } = 1;
}
