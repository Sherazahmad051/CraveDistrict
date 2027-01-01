using CraveDistrict.Application.Features.Discounts.DTOs;

namespace CraveDistrict.Application.Features.Discounts.Interfaces;

public interface IDiscountService
{
    Task<IReadOnlyList<DiscountDto>> ListAsync(CancellationToken ct = default);
    Task AddAsync(DiscountInput input, CancellationToken ct = default);
    Task UpdateAsync(int id, DiscountInput input, CancellationToken ct = default);
    Task RemoveAsync(int id, CancellationToken ct = default);

    /// <summary>Checks a promo code for a subtotal. Validation never consumes the code.</summary>
    Task<DiscountValidationResult> ValidateAsync(string code, decimal subtotal, CancellationToken ct = default);
}
