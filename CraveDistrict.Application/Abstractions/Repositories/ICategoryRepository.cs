using CraveDistrict.Domain.Entities.Catalog;

namespace CraveDistrict.Application.Abstractions.Repositories;

public interface ICategoryRepository
{
    Task<IReadOnlyList<Category>> GetAllAsync(CancellationToken ct = default);
    Task<Category?> GetBySlugAsync(string slug, CancellationToken ct = default);
    void Add(Category category);
}
