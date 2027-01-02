using CraveDistrict.Application.Features.Orders.DTOs;
using CraveDistrict.Domain.Entities.Ordering;

namespace CraveDistrict.Application.Features.Orders.Interfaces;

public interface IOrderService
{
    /// <summary>Prices and saves an order using server-side menu prices. Repeating the key returns the same order.</summary>
    Task<Order> PlaceAsync(PlaceOrder request, string key, CancellationToken ct);

    /// <summary>Calculates the same totals an order would get, without saving anything or redeeming a promo code.</summary>
    Task<OrderQuote> QuoteAsync(QuoteOrder request, CancellationToken ct);
}
