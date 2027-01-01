using CraveDistrict.Domain.Entities.Customers;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CraveDistrict.Infrastructure.Persistence.Configurations;

public class CustomerConfiguration : IEntityTypeConfiguration<Customer>
{
    public void Configure(EntityTypeBuilder<Customer> b)
    {
        b.ToTable("Customer");
        b.Property(x => x.Name).HasMaxLength(120);
        b.Property(x => x.Phone).HasMaxLength(20);
        b.Property(x => x.UserId).HasMaxLength(450);
        b.HasIndex(x => x.Phone);
    }
}
