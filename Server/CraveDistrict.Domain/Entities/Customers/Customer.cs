using CraveDistrict.Domain.Common;

namespace CraveDistrict.Domain.Entities.Customers;

/// <summary>Customer record reserved for the customer accounts / loyalty phase.</summary>
public class Customer : BaseEntity
{
    public required string Name { get; set; }
    public required string Phone { get; set; }
    public string? UserId { get; set; }
}
