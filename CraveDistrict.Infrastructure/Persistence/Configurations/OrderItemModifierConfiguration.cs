using CraveDistrict.Domain.Entities.Ordering;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CraveDistrict.Infrastructure.Persistence.Configurations;

public class OrderItemModifierConfiguration : IEntityTypeConfiguration<OrderItemModifier>
{
    public void Configure(EntityTypeBuilder<OrderItemModifier> b)
    {
        b.ToTable("OrderItemModifier");
        b.Property(x => x.NameSnapshot).HasMaxLength(200);
        b.Property(x => x.PriceSnapshot).HasPrecision(18, 2);
        b.HasIndex(x => x.OrderItemId);
        b.HasOne<OrderItem>().WithMany().HasForeignKey(x => x.OrderItemId).OnDelete(DeleteBehavior.Cascade);
    }
}
