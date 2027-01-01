using CraveDistrict.Domain.Common;

namespace CraveDistrict.Domain.Entities.Catalog;

public class ProductVariant : BaseEntity
{
    public int ProductId { get; set; }
    public required string Name { get; set; }
    public decimal Price { get; set; }
}
