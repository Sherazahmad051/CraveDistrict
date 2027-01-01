using System.Security.Cryptography;
using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Application.Common.Interfaces;
using CraveDistrict.Application.Features.Discounts.DTOs;
using CraveDistrict.Application.Features.Discounts.Interfaces;
using CraveDistrict.Application.Features.Orders.DTOs;
using CraveDistrict.Application.Features.Orders.Interfaces;
using CraveDistrict.Application.Features.Settings.Interfaces;
using CraveDistrict.Domain.Entities.Ordering;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Application.Features.Orders.Services;

public class OrderService(
    IOrderRepository orders,
    IProductRepository products,
    IDiscountService discounts,
    ISettingsService settings,
    IDateTimeService clock) : IOrderService
{
    public async Task<Order> PlaceAsync(PlaceOrder request, string key, CancellationToken ct)
    {
        if (await orders.FindByKeyAsync(key, ct) is { } existing) return existing;
        if (!Enum.IsDefined(request.Type)) throw new ArgumentException("Unknown order type.");
        if (request.Type == OrderType.Delivery && string.IsNullOrWhiteSpace(request.Address))
            throw new ArgumentException("Delivery needs an address.");

        var catalog = await products.GetActiveWithDetailsAsync(request.Lines.Select(l => l.ProductId).Distinct().ToArray(), ct);
        var items = request.Lines.Select(line =>
        {
            var product = catalog.FirstOrDefault(p => p.Id == line.ProductId);
            var variant = product?.Variants.FirstOrDefault(v => v.Id == line.VariantId);
            if (product is null || variant is null || line.Quantity is < 1 or > 50)
                throw new ArgumentException("An item is no longer available.");
            var addons = product.Addons.Where(a => line.AddonIds.Contains(a.Id)).ToList();
            if (addons.Count != line.AddonIds.Distinct().Count()) throw new ArgumentException("An extra is not available.");
            var unit = variant.Price + addons.Sum(a => a.Price);
            return new OrderItem
            {
                ProductId = product.Id, Name = product.Name, Variant = variant.Name,
                Addons = string.Join(", ", addons.Select(a => a.Name)),
                UnitPrice = unit, Quantity = line.Quantity, LineTotal = unit * line.Quantity
            };
        }).ToList();

        var pricing = await settings.GetAsync(ct);
        var subtotal = items.Sum(i => i.LineTotal);
        DiscountValidationResult? promo = null;
        if (!string.IsNullOrWhiteSpace(request.DiscountCode))
        {
            promo = await discounts.ValidateAsync(request.DiscountCode, subtotal, ct);
            if (!promo.Valid) throw new ArgumentException(promo.Message ?? "This promo code is not valid.");
        }

        // Tax follows the discounted subtotal; the delivery fee is never discounted.
        var discount = promo?.DiscountAmount ?? 0;
        var tax = Math.Round((subtotal - discount) * pricing.TaxRate, 2, MidpointRounding.AwayFromZero);
        var fee = request.Type == OrderType.Delivery ? pricing.DeliveryFee : 0;
        var order = new Order
        {
            Number = $"CD-{clock.UtcNow:yyMMdd}-{Convert.ToHexString(RandomNumberGenerator.GetBytes(4))}",
            IdempotencyKey = key, TrackingToken = Convert.ToHexString(RandomNumberGenerator.GetBytes(24)),
            Type = request.Type, CustomerName = request.Name.Trim(), Phone = request.Phone,
            Address = request.Address?.Trim(), TableNumber = request.TableNumber,
            Items = items, Subtotal = subtotal, Tax = tax, DeliveryFee = fee, Total = subtotal + tax + fee
        };
        if (promo is not null) order.ApplyDiscount(promo.Code, promo.DiscountAmount);

        if (await orders.TryAddAsync(order, ct))
        {
            // Count the code only after the order is stored; a repeated key returns above without redeeming again.
            if (promo is not null) await discounts.RedeemAsync(promo.Code, ct);
            return order;
        }
        return await orders.FindByKeyAsync(key, ct) ?? throw new InvalidOperationException("Order was not saved.");
    }
}
