using CraveDistrict.Domain.Entities.Catalog;
using CraveDistrict.Domain.Entities.Customers;
using CraveDistrict.Domain.Entities.Discounts;
using CraveDistrict.Domain.Entities.Inventory;
using CraveDistrict.Domain.Entities.Kitchen;
using CraveDistrict.Domain.Entities.Ordering;
using CraveDistrict.Domain.Entities.Payments;
using CraveDistrict.Domain.Entities.Settings;
using CraveDistrict.Infrastructure.Identity;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace CraveDistrict.Infrastructure.Tests;

public class ModelTests
{
    // Only builds the model; no database connection is opened.
    private static ApplicationDbContext NewContext() =>
        new(new DbContextOptionsBuilder<ApplicationDbContext>().UseSqlServer("Server=localhost;Database=unused;Trusted_Connection=True;TrustServerCertificate=True").Options);

    [Fact]
    public void Every_planned_entity_is_mapped_to_its_table()
    {
        using var db = NewContext();

        var expected = new Dictionary<Type, string>
        {
            [typeof(Category)] = "Categories",
            [typeof(Product)] = "Products",
            [typeof(ProductImage)] = "ProductImage",
            [typeof(ProductVariant)] = "ProductVariant",
            [typeof(ProductAddon)] = "ProductAddon",
            [typeof(ModifierGroup)] = "ModifierGroup",
            [typeof(ModifierOption)] = "ModifierOption",
            [typeof(Order)] = "Orders",
            [typeof(OrderItem)] = "OrderItem",
            [typeof(OrderItemModifier)] = "OrderItemModifier",
            [typeof(OrderStatusHistory)] = "OrderStatusHistory",
            [typeof(Payment)] = "Payment",
            [typeof(Customer)] = "Customer",
            [typeof(KitchenTicket)] = "KitchenTicket",
            [typeof(InventoryItem)] = "InventoryItem",
            [typeof(StockTransaction)] = "StockTransaction",
            [typeof(Discount)] = "Discount",
            [typeof(RestaurantSetting)] = "RestaurantSetting",
            [typeof(RefreshToken)] = "RefreshToken"
        };

        foreach (var (type, table) in expected)
            Assert.Equal(table, db.Model.FindEntityType(type)?.GetTableName());
    }

    [Fact]
    public void Status_history_replaces_the_old_change_table()
    {
        using var db = NewContext();

        Assert.NotNull(db.Model.FindEntityType(typeof(OrderStatusHistory)));
        Assert.DoesNotContain(db.Model.GetEntityTypes(), t => t.ClrType.Name == "OrderStatusChange");
    }
}
