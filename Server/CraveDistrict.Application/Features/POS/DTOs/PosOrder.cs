using System.ComponentModel.DataAnnotations;
using CraveDistrict.Application.Features.Orders.DTOs;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Application.Features.POS.DTOs;

public record PosOrder(OrderType Type, [StringLength(10)] string? TableNumber, [Required, MinLength(1), MaxLength(50)] OrderLine[] Lines,
    [StringLength(40)] string? DiscountCode = null);

public record PosOrderResult(string Number, decimal Total, decimal Subtotal, decimal DiscountAmount, string? DiscountCode);
