using CraveDistrict.Domain.Common;

namespace CraveDistrict.Domain.Entities.Catalog;

public class Category : BaseEntity
{
    public required string Name { get; set; }
    public required string Slug { get; set; }
    public int SortOrder { get; set; }
}
