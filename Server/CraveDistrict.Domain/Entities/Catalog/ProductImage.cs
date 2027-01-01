using CraveDistrict.Domain.Common;

namespace CraveDistrict.Domain.Entities.Catalog;

/// <summary>Product photo. The image upload screen is planned for a later phase.</summary>
public class ProductImage : BaseEntity
{
    public int ProductId { get; set; }
    public required string Path { get; set; }
    public int SortOrder { get; set; }
}
