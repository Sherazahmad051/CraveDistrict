using CraveDistrict.Domain.Common;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Domain.Entities.Inventory;

public class StockTransaction : BaseEntity
{
    public int InventoryItemId { get; set; }
    public StockType Type { get; set; }
    public decimal Change { get; set; }
    public decimal Balance { get; set; }
    public required string Reason { get; set; }
    public required string UserId { get; set; }
    public DateTime At { get; set; } = DateTime.UtcNow;
}
