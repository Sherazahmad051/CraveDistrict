using CraveDistrict.Domain.Common;

namespace CraveDistrict.Domain.Entities.Ordering;

public class OrderItem : BaseEntity
{
    public int OrderId { get; set; }
    public int ProductId { get; set; }
    public required string Name { get; set; }
    public required string Variant { get; set; }
    public string Addons { get; set; } = "";
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
    public decimal LineTotal { get; set; }
}
