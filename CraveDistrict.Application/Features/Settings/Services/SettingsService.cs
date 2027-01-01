using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Application.Common;
using CraveDistrict.Application.Common.Interfaces;
using CraveDistrict.Application.Features.Settings.DTOs;
using CraveDistrict.Application.Features.Settings.Interfaces;
using CraveDistrict.Domain.Entities.Settings;

namespace CraveDistrict.Application.Features.Settings.Services;

public class SettingsService(
    IRestaurantSettingRepository settings,
    IUnitOfWork unitOfWork,
    RestaurantProfile profile,
    PricingSettings pricing) : ISettingsService
{
    public async Task<SettingsDto> GetAsync(CancellationToken ct = default) =>
        await settings.GetAsync(ct) is { } row
            ? Map(row)
            : new SettingsDto(profile.Name, profile.Address, profile.Phone, pricing.TaxRate, pricing.DeliveryFee, 80);

    public async Task<SettingsDto> UpdateAsync(SettingsInput input, CancellationToken ct = default)
    {
        var name = input.Name.Trim();
        if (name.Length == 0) throw new ArgumentException("Enter the restaurant name.");
        if (input.TaxRate is < 0 or > 1) throw new ArgumentException("Tax rate must be a fraction between 0 and 1.");
        if (input.DeliveryFee < 0) throw new ArgumentException("Delivery fee cannot be negative.");
        if (input.ReceiptWidthMm is < 20 or > 200) throw new ArgumentException("Receipt width must be between 20 and 200 mm.");

        var row = await settings.GetAsync(ct);
        if (row is null)
        {
            row = new RestaurantSetting { Name = name };
            settings.Add(row);
        }
        (row.Name, row.Address, row.Phone) = (name, (input.Address ?? "").Trim(), (input.Phone ?? "").Trim());
        (row.TaxRate, row.DeliveryFee, row.ReceiptWidthMm) = (input.TaxRate, input.DeliveryFee, input.ReceiptWidthMm);
        await unitOfWork.SaveChangesAsync(ct);
        return Map(row);
    }

    private static SettingsDto Map(RestaurantSetting row) =>
        new(row.Name, row.Address, row.Phone, row.TaxRate, row.DeliveryFee, row.ReceiptWidthMm);
}
