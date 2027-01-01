using CraveDistrict.Domain.Entities.Inventory;
using CraveDistrict.Domain.Enums;
using Xunit;

namespace CraveDistrict.Domain.Tests;

public class InventoryTests
{
    private static InventoryItem New() => new() { Name = "Chicken", Unit = "kg" };

    [Fact]
    public void Stock_in_and_out_updates_quantity_and_history()
    {
        var item = New();
        item.Apply(StockType.In, 10, "Delivery", "u");
        item.Apply(StockType.Out, 3, "Kitchen", "u");

        Assert.Equal(7, item.Quantity);
        Assert.Equal(2, item.Transactions.Count);
        Assert.Equal(-3, item.Transactions[1].Change);
        Assert.Equal(7, item.Transactions[1].Balance);
    }

    [Fact]
    public void Stock_cannot_go_below_zero()
    {
        var item = New();
        Assert.Throws<ArgumentException>(() => item.Apply(StockType.Out, 1, "Kitchen", "u"));
    }

    [Fact]
    public void Adjustment_sets_the_counted_quantity()
    {
        var item = New();
        item.Apply(StockType.In, 10, "Delivery", "u");
        item.Apply(StockType.Adjustment, 8, "Count", "u");

        Assert.Equal(8, item.Quantity);
        Assert.Equal(-2, item.Transactions[1].Change);
    }
}
