using System.ComponentModel.DataAnnotations;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Application.Features.Discounts.DTOs;

public record DiscountDto(
    int Id,
    string Code,
    DiscountType Type,
    decimal Value,
    DateTime? ValidFrom,
    DateTime? ValidTo,
    decimal MinOrder,
    int? UsageLimit,
    int TimesUsed);

/// <summary><c>Value</c> is a percentage (1-100) for <c>Percentage</c> codes, otherwise an amount in PKR.</summary>
public record DiscountInput(
    [Required, StringLength(40, MinimumLength = 2)] string Code,
    DiscountType Type,
    [Range(0.01, 1000000)] decimal Value,
    DateTime? ValidFrom = null,
    DateTime? ValidTo = null,
    [Range(0, 10000000)] decimal MinOrder = 0,
    [Range(1, 1000000)] int? UsageLimit = null);

public record DiscountValidationRequest(
    [Required, StringLength(40)] string Code,
    [Range(0, 100000000)] decimal Subtotal);

public record DiscountValidationResult(bool Valid, string Code, decimal DiscountAmount, decimal NewTotal, string? Message);
