using CraveDistrict.Domain.Common;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Domain.Entities.Payments;

public class Payment : BaseEntity
{
    public int OrderId { get; set; }
    public PaymentMethod Method { get; set; }
    public decimal Amount { get; set; }
    public decimal Tendered { get; set; }
    public decimal Change { get; set; }
    public required string UserId { get; set; }
    public DateTime At { get; set; } = DateTime.UtcNow;
}
