using CraveDistrict.Domain.Common;

namespace CraveDistrict.Domain.Entities.Catalog;

/// <summary>An optional extra a customer can add to a product (for example Extra Cheese).</summary>
public class ProductAddon : BaseEntity
{
    public int ProductId { get; set; }
    public required string Name { get; set; }
    public decimal Price { get; set; }
}
