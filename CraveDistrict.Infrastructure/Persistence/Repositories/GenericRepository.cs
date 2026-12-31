using CraveDistrict.Domain.Common;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;

namespace CraveDistrict.Infrastructure.Persistence.Repositories;

/// <summary>Shared data-access helpers for entity repositories.</summary>
public abstract class GenericRepository<T>(ApplicationDbContext db) where T : BaseEntity
{
    protected ApplicationDbContext Db { get; } = db;
    protected DbSet<T> Set => Db.Set<T>();

    public virtual Task<T?> GetByIdAsync(int id, CancellationToken ct = default) =>
        Set.FirstOrDefaultAsync(e => e.Id == id, ct);

    public virtual void Add(T entity) => Set.Add(entity);

    public virtual void Remove(T entity) => Set.Remove(entity);
}
