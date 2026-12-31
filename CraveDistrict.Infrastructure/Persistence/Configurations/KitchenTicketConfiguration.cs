using CraveDistrict.Domain.Entities.Kitchen;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CraveDistrict.Infrastructure.Persistence.Configurations;

public class KitchenTicketConfiguration : IEntityTypeConfiguration<KitchenTicket>
{
    public void Configure(EntityTypeBuilder<KitchenTicket> b)
    {
        b.ToTable("KitchenTicket");
        b.Property(x => x.Number).HasMaxLength(30);
        b.HasIndex(x => x.OrderId).IsUnique();
    }
}
