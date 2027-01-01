using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Application.Features.Billing.DTOs;
using CraveDistrict.Application.Features.Billing.Interfaces;
using CraveDistrict.Application.Features.Settings.Interfaces;

namespace CraveDistrict.Application.Features.Billing.Services;

public class BillingService(IOrderRepository orders, ISettingsService settings) : IBillingService
{
    public async Task<BillDto?> BillAsync(string number, CancellationToken ct = default)
    {
        var order = await orders.FindByNumberAsync(number, ct);
        if (order is null) return null;
        var restaurant = await settings.GetAsync(ct);
        return new BillDto(
            order.Number, order.Status.ToString(), order.Type.ToString(), order.TableNumber,
            DateTime.SpecifyKind(order.CreatedAt, DateTimeKind.Utc),
            restaurant.Name, restaurant.Address, restaurant.Phone,
            order.Items.Select(i => new BillLineDto(i.Name, i.Variant, i.Addons, i.Quantity, i.UnitPrice, i.LineTotal)).ToList(),
            order.Subtotal, order.DiscountCode, order.DiscountAmount, order.Tax, order.DeliveryFee, order.Total,
            order.Payment is not null, order.Payment?.Method.ToString(), order.Payment?.Tendered, order.Payment?.Change);
    }
}
