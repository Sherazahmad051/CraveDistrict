using CraveDistrict.Domain.Entities.Catalog;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CraveDistrict.Infrastructure.Persistence.Configurations;

public class ModifierOptionConfiguration : IEntityTypeConfiguration<ModifierOption>
{
    public void Configure(EntityTypeBuilder<ModifierOption> b)
    {
        b.ToTable("ModifierOption");
        b.Property(x => x.Name).HasMaxLength(120);
        b.Property(x => x.PriceDelta).HasPrecision(18, 2);
    }
}
