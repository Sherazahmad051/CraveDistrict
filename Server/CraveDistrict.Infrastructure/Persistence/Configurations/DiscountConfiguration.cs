using CraveDistrict.Domain.Entities.Discounts;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CraveDistrict.Infrastructure.Persistence.Configurations;

public class DiscountConfiguration : IEntityTypeConfiguration<Discount>
{
    public void Configure(EntityTypeBuilder<Discount> b)
    {
        b.ToTable("Discount");
        b.Property(x => x.Code).HasMaxLength(40);
        b.Property(x => x.Value).HasPrecision(18, 2);
        b.Property(x => x.MinOrder).HasPrecision(18, 2);
        b.HasIndex(x => x.Code).IsUnique();
    }
}
