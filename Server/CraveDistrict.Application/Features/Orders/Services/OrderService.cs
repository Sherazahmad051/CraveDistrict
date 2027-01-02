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

        var items = await PriceLinesAsync(request.Lines, ct);
        var quote = await PriceAsync(request.Type, items, request.DiscountCode, ct);

        var order = new Order
        {
            Number = $"CD-{clock.UtcNow:yyMMdd}-{Convert.ToHexString(RandomNumberGenerator.GetBytes(4))}",
            IdempotencyKey = key, TrackingToken = Convert.ToHexString(RandomNumberGenerator.GetBytes(24)),
            Type = request.Type, CustomerName = request.Name.Trim(), Phone = request.Phone,
            Address = request.Address?.Trim(), TableNumber = request.TableNumber,
            Items = items, Subtotal = quote.Subtotal, Tax = quote.Tax, DeliveryFee = quote.DeliveryFee,
            Total = quote.Subtotal + quote.Tax + quote.DeliveryFee
        };
        if (quote.DiscountCode is not null) order.ApplyDiscount(quote.DiscountCode, quote.DiscountAmount);

        if (await orders.TryAddAsync(order, ct))
        {
            // Count the code only after the order is stored; a repeated key returns above without redeeming again.
            if (quote.DiscountCode is not null) await discounts.RedeemAsync(quote.DiscountCode, ct);
            return order;
        }
        return await orders.FindByKeyAsync(key, ct) ?? throw new InvalidOperationException("Order was not saved.");
    }

    public async Task<OrderQuote> QuoteAsync(QuoteOrder request, CancellationToken ct)
    {
        if (!Enum.IsDefined(request.Type)) throw new ArgumentException("Unknown order type.");
        var items = await PriceLinesAsync(request.Lines, ct);
        return await PriceAsync(request.Type, items, request.DiscountCode, ct);
    }

    /// <summary>Prices the lines from the live catalogue. Shared by placing and quoting so both always agree.</summary>
    private async Task<List<OrderItem>> PriceLinesAsync(OrderLine[] lines, CancellationToken ct)
    {
        var catalog = await products.GetActiveWithDetailsAsync(lines.Select(l => l.ProductId).Distinct().ToArray(), ct);
        return lines.Select(line =>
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
    }

    private async Task<OrderQuote> PriceAsync(OrderType type, List<OrderItem> items, string? discountCode, CancellationToken ct)
    {
        var pricing = await settings.GetAsync(ct);
        var subtotal = items.Sum(i => i.LineTotal);
        DiscountValidationResult? promo = null;
        if (!string.IsNullOrWhiteSpace(discountCode))
        {
            promo = await discounts.ValidateAsync(discountCode, subtotal, ct);
            if (!promo.Valid) throw new ArgumentException(promo.Message ?? "This promo code is not valid.");
        }

        // Tax follows the discounted subtotal; the delivery fee is never discounted.
        var discount = promo?.DiscountAmount ?? 0;
        var tax = Math.Round((subtotal - discount) * pricing.TaxRate, 2, MidpointRounding.AwayFromZero);
        var fee = type == OrderType.Delivery ? pricing.DeliveryFee : 0;
        return new OrderQuote(subtotal, promo?.Code, discount, tax, fee, subtotal - discount + tax + fee);
    }
}
