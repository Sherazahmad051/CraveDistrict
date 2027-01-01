using CraveDistrict.Application.Features.Customers.DTOs;

namespace CraveDistrict.Application.Features.Customers.Interfaces;

public interface ICustomerService
{
    Task<IReadOnlyList<CustomerDto>> CustomersAsync(string? search, CancellationToken ct = default);
    Task<CustomerDto?> CustomerAsync(int id, CancellationToken ct = default);
    Task AddAsync(CustomerInput input, CancellationToken ct = default);
    Task UpdateAsync(int id, CustomerInput input, CancellationToken ct = default);
    Task RemoveAsync(int id, CancellationToken ct = default);
}
