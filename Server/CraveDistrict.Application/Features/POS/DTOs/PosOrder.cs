using System.ComponentModel.DataAnnotations;
using CraveDistrict.Application.Features.Orders.DTOs;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Application.Features.POS.DTOs;

public record PosOrder(OrderType Type, [StringLength(10)] string? TableNumber, [Required, MinLength(1), MaxLength(50)] OrderLine[] Lines);

public record PosOrderResult(string Number, decimal Total);
