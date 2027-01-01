using CraveDistrict.Domain.Entities.Inventory;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CraveDistrict.Infrastructure.Persistence.Configurations;

public class InventoryItemConfiguration : IEntityTypeConfiguration<InventoryItem>
{
    public void Configure(EntityTypeBuilder<InventoryItem> b)
    {
        // Keep the original singular table name used by the first schema.
        b.ToTable("InventoryItem");
        b.HasIndex(x => x.Name).IsUnique();
        b.Property(x => x.Name).HasMaxLength(80);
        b.Property(x => x.Quantity).HasPrecision(18, 3);
        b.Property(x => x.ReorderLevel).HasPrecision(18, 3);
        b.Property(x => x.RowVersion).IsRowVersion();
        b.OwnsMany(x => x.Transactions, t =>
        {
            t.Property(x => x.Change).HasPrecision(18, 3);
            t.Property(x => x.Balance).HasPrecision(18, 3);
        });
    }
}
