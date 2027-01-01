using CraveDistrict.Domain.Entities.Discounts;

namespace CraveDistrict.Application.Abstractions.Repositories;

public interface IDiscountRepository
{
    Task<IReadOnlyList<Discount>> ListAsync(CancellationToken ct = default);
    Task<Discount?> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Discount?> GetByCodeAsync(string code, CancellationToken ct = default);
    void Add(Discount discount);
    void Remove(Discount discount);
}
