namespace CraveDistrict.Application.Common.Interfaces;

/// <summary>Commits all pending changes tracked in one request.</summary>
public interface IUnitOfWork
{
    Task<int> SaveChangesAsync(CancellationToken ct = default);
}
