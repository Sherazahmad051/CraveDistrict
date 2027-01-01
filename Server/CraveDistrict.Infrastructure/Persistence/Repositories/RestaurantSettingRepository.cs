using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Domain.Entities.Settings;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;

namespace CraveDistrict.Infrastructure.Persistence.Repositories;

public class RestaurantSettingRepository(ApplicationDbContext db) : GenericRepository<RestaurantSetting>(db), IRestaurantSettingRepository
{
    public Task<RestaurantSetting?> GetAsync(CancellationToken ct = default) =>
        Db.RestaurantSettings.OrderBy(s => s.Id).FirstOrDefaultAsync(ct);
}
