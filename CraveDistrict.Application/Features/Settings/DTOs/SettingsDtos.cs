using System.ComponentModel.DataAnnotations;

namespace CraveDistrict.Application.Features.Settings.DTOs;

public record SettingsDto(
    string Name,
    string Address,
    string Phone,
    decimal TaxRate,
    decimal DeliveryFee,
    int ReceiptWidthMm);

/// <summary><c>TaxRate</c> is a fraction: 0.16 means 16%.</summary>
public record SettingsInput(
    [Required, StringLength(120)] string Name,
    [StringLength(300)] string? Address,
    [StringLength(40)] string? Phone,
    [Range(0, 1)] decimal TaxRate,
    [Range(0, 100000)] decimal DeliveryFee,
    [Range(20, 200)] int ReceiptWidthMm = 80);
