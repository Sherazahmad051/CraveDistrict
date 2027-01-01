using System.ComponentModel.DataAnnotations;

namespace CraveDistrict.Application.Features.Authentication.DTOs;

public record LoginRequest([Required, EmailAddress] string Email, [Required] string Password);
