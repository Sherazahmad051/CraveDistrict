using CraveDistrict.Domain.Entities.Ordering;

namespace CraveDistrict.Application.Abstractions.Repositories;

public interface IOrderRepository
{
    Task<Order?> FindByKeyAsync(string key, CancellationToken ct = default);
    Task<Order?> FindByNumberAsync(string number, CancellationToken ct = default);
    Task<IReadOnlyList<Order>> ListAsync(int page, CancellationToken ct = default);
    Task<bool> TryAddAsync(Order order, CancellationToken ct = default);
    Task SaveAsync(CancellationToken ct = default);
}
