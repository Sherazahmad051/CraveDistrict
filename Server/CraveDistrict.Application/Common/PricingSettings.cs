namespace CraveDistrict.Application.Common;

/// <summary>Tax rate and delivery fee used when pricing a new order (from configuration).</summary>
public record PricingSettings(decimal TaxRate, decimal DeliveryFee);
