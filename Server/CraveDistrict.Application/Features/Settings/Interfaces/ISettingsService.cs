using CraveDistrict.Application.Features.Settings.DTOs;

namespace CraveDistrict.Application.Features.Settings.Interfaces;

public interface ISettingsService
{
    /// <summary>Saved restaurant settings, or configuration defaults while none are saved.</summary>
    Task<SettingsDto> GetAsync(CancellationToken ct = default);

    /// <summary>Creates or updates the single restaurant settings row.</summary>
    Task<SettingsDto> UpdateAsync(SettingsInput input, CancellationToken ct = default);
}
