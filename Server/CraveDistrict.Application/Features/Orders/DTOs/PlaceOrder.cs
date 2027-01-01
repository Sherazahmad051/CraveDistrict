using System.ComponentModel.DataAnnotations;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Application.Features.Orders.DTOs;

public record PlaceOrder([Required, StringLength(80)] string Name, [Required, RegularExpression(@"^03\d{9}$")] string Phone,
    OrderType Type, [StringLength(300)] string? Address, [StringLength(10)] string? TableNumber,
    [Required, MinLength(1), MaxLength(50)] OrderLine[] Lines, [StringLength(40)] string? DiscountCode = null);
