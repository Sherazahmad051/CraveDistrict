using CraveDistrict.Domain.Common;

namespace CraveDistrict.Domain.Entities.Catalog;

/// <summary>Named group of choices such as "Choose your sauce". Planned for a later phase.</summary>
public class ModifierGroup : BaseEntity
{
    public required string Name { get; set; }
    public int MinSelect { get; set; }
    public int MaxSelect { get; set; } = 1;
    public List<ModifierOption> Options { get; set; } = [];
}
