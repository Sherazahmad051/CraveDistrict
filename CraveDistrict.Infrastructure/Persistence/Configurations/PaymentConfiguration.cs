using CraveDistrict.Domain.Entities.Ordering;
using CraveDistrict.Domain.Entities.Payments;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CraveDistrict.Infrastructure.Persistence.Configurations;

public class PaymentConfiguration : IEntityTypeConfiguration<Payment>
{
    public void Configure(EntityTypeBuilder<Payment> b)
    {
        b.ToTable("Payment");
        b.HasOne<Order>().WithOne(o => o.Payment).HasForeignKey<Payment>(p => p.OrderId);
    }
}
