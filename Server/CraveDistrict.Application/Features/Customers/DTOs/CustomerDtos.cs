using System.ComponentModel.DataAnnotations;

namespace CraveDistrict.Application.Features.Customers.DTOs;

public record CustomerDto(int Id, string Name, string Phone, string? UserId);

public record CustomerInput(
    [Required, StringLength(120)] string Name,
    [Required, RegularExpression(@"^03\d{9}$", ErrorMessage = "Enter a phone number like 03001234567.")] string Phone,
    [StringLength(450)] string? UserId = null);
