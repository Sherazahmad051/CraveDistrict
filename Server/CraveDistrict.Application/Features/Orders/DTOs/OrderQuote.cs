using System.ComponentModel.DataAnnotations;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Application.Features.Orders.DTOs;

/// <summary>Price preview request: same lines as an order, without customer details.</summary>
public record QuoteOrder(OrderType Type, [Required, MinLength(1), MaxLength(50)] OrderLine[] Lines,
    [StringLength(40)] string? DiscountCode = null);

/// <summary>Server-calculated totals for a cart preview. Charges nothing and redeems no promo code.</summary>
public record OrderQuote(decimal Subtotal, string? DiscountCode, decimal DiscountAmount, decimal Tax, decimal DeliveryFee, decimal Total);
