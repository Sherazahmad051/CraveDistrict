using CraveDistrict.Domain.Common;

namespace CraveDistrict.Domain.Entities.Catalog;

public class Product : BaseEntity
{
    public int CategoryId { get; set; }
    public Category? Category { get; set; }
    public required string Name { get; set; }
    public required string Slug { get; set; }
    public required string Sku { get; set; }
    public string Description { get; set; } = "";
    public bool IsActive { get; set; } = true;
    public bool IsFeatured { get; set; }
    public List<ProductVariant> Variants { get; set; } = [];
    public List<ProductAddon> Addons { get; set; } = [];

    public decimal StartingPrice() => Variants.Count > 0
        ? Variants.Min(v => v.Price)
        : throw new InvalidOperationException($"Product '{Name}' has no variant.");
}
