using CraveDistrict.Domain.Entities.Settings;

namespace CraveDistrict.Application.Abstractions.Repositories;

public interface IRestaurantSettingRepository
{
    /// <summary>The single restaurant settings row, or null when nothing has been saved yet.</summary>
    Task<RestaurantSetting?> GetAsync(CancellationToken ct = default);

    void Add(RestaurantSetting setting);
}
