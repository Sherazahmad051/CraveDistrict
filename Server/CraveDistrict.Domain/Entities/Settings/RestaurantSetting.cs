using CraveDistrict.Domain.Common;

namespace CraveDistrict.Domain.Entities.Settings;

/// <summary>Restaurant profile and billing defaults. The settings screen is planned for a later phase.</summary>
public class RestaurantSetting : BaseEntity
{
    public required string Name { get; set; }
    public string Address { get; set; } = "";
    public string Phone { get; set; } = "";
    public decimal TaxRate { get; set; }
    public decimal DeliveryFee { get; set; }
    public int ReceiptWidthMm { get; set; } = 80;
}
