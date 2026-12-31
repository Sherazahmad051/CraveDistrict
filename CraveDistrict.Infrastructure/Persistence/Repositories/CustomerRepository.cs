using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Domain.Entities.Customers;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;

namespace CraveDistrict.Infrastructure.Persistence.Repositories;

public class CustomerRepository(ApplicationDbContext db) : GenericRepository<Customer>(db), ICustomerRepository
{
    public Task<Customer?> GetByPhoneAsync(string phone, CancellationToken ct = default) =>
        Db.Customers.FirstOrDefaultAsync(c => c.Phone == phone, ct);
}
