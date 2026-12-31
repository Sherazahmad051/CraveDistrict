using CraveDistrict.Domain.Common;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Domain.Entities.Inventory;

public class InventoryItem : BaseEntity
{
    public required string Name { get; set; }
    public required string Unit { get; set; }
    public decimal Quantity { get; private set; }
    public decimal ReorderLevel { get; set; }
    public byte[] RowVersion { get; set; } = [];
    public List<StockTransaction> Transactions { get; set; } = [];

    // For Adjustment, amount is the counted quantity on the shelf.
    public void Apply(StockType type, decimal amount, string reason, string userId)
    {
        if (!Enum.IsDefined(type) || amount < 0 || (type != StockType.Adjustment && amount == 0))
            throw new ArgumentException("Enter a valid quantity.");
        var next = type switch { StockType.In => Quantity + amount, StockType.Out => Quantity - amount, _ => amount };
        if (next < 0) throw new ArgumentException("Not enough stock.");
        Transactions.Add(new StockTransaction { Type = type, Change = next - Quantity, Balance = next, Reason = reason, UserId = userId });
        Quantity = next;
    }
}
