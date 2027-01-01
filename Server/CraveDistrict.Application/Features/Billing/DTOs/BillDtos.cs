namespace CraveDistrict.Application.Features.Billing.DTOs;

public record BillLineDto(string Name, string Variant, string Addons, int Quantity, decimal UnitPrice, decimal LineTotal);

public record BillDto(
    string Number,
    string Status,
    string Type,
    string? TableNumber,
    DateTime CreatedAt,
    string Restaurant,
    string Address,
    string Phone,
    IReadOnlyList<BillLineDto> Items,
    decimal Subtotal,
    string? DiscountCode,
    decimal DiscountAmount,
    decimal Tax,
    decimal DeliveryFee,
    decimal Total,
    bool Paid,
    string? PaymentMethod,
    decimal? Tendered,
    decimal? Change);
