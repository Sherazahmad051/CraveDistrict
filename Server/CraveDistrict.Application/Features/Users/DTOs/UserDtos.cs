using System.ComponentModel.DataAnnotations;

namespace CraveDistrict.Application.Features.Users.DTOs;

public record UserInput([Required, EmailAddress] string Email, [Required] string Password, [Required] string Role);

public record UserDto(string Id, string Email, string Role, bool Active);

public record ResetPasswordRequest([Required] string NewPassword);

public record SetRoleRequest([Required] string Role);
