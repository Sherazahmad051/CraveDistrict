using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Domain.Entities.Customers;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;

namespace CraveDistrict.Infrastructure.Persistence.Repositories;

public class CustomerRepository(ApplicationDbContext db) : GenericRepository<Customer>(db), ICustomerRepository
{
    public async Task<IReadOnlyList<Customer>> ListAsync(string? search, CancellationToken ct = default)
    {
        var query = Db.Customers.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(c => c.Name.Contains(term) || c.Phone.Contains(term));
        }
        return await query.OrderBy(c => c.Name).ThenBy(c => c.Id).ToListAsync(ct);
    }

    public Task<Customer?> GetByPhoneAsync(string phone, CancellationToken ct = default) =>
        Db.Customers.FirstOrDefaultAsync(c => c.Phone == phone, ct);
}
