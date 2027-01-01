using CraveDistrict.Domain.Entities.Customers;

namespace CraveDistrict.Application.Abstractions.Repositories;

public interface ICustomerRepository
{
    Task<IReadOnlyList<Customer>> ListAsync(string? search, CancellationToken ct = default);
    Task<Customer?> GetByIdAsync(int id, CancellationToken ct = default);
    Task<Customer?> GetByPhoneAsync(string phone, CancellationToken ct = default);
    void Add(Customer customer);
    void Remove(Customer customer);
}
