using CraveDistrict.Application.Features.Payments.DTOs;
using CraveDistrict.Application.Features.POS.DTOs;

namespace CraveDistrict.Application.Features.POS.Interfaces;

public interface IPosService
{
    /// <summary>Creates a counter order (dine-in or takeaway) using the same pricing rules as the website.</summary>
    Task<PosOrderResult> CreateAsync(PosOrder request, string key, CancellationToken ct);

    /// <summary>Takes payment for an order. Returns null when the order number does not exist.</summary>
    Task<PaymentResult?> PayAsync(string number, PayRequest request, CancellationToken ct);
}
