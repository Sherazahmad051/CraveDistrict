using CraveDistrict.Application.Features.Billing.DTOs;

namespace CraveDistrict.Application.Features.Billing.Interfaces;

public interface IBillingService
{
    /// <summary>Bill for an order, available before and after payment.</summary>
    Task<BillDto?> BillAsync(string number, CancellationToken ct = default);
}
