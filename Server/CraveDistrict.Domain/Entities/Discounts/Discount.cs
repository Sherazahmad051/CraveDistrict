using CraveDistrict.Domain.Common;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Domain.Entities.Discounts;

/// <summary>Promo code. The discounts feature is planned for a later phase.</summary>
public class Discount : BaseEntity
{
    public required string Code { get; set; }
    public DiscountType Type { get; set; }
    public decimal Value { get; set; }
    public DateTime? ValidFrom { get; set; }
    public DateTime? ValidTo { get; set; }
    public decimal MinOrder { get; set; }
    public int? UsageLimit { get; set; }
    public int TimesUsed { get; set; }
}
