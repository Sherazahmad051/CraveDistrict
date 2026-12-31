using CraveDistrict.Domain.Common;

namespace CraveDistrict.Domain.Entities.Catalog;

/// <summary>A single choice inside a modifier group. Planned for a later phase.</summary>
public class ModifierOption : BaseEntity
{
    public int ModifierGroupId { get; set; }
    public required string Name { get; set; }
    public decimal PriceDelta { get; set; }
}
