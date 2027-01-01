using System.Security.Claims;
using CraveDistrict.Application.Common.Interfaces;
using CraveDistrict.Application.Features.Authentication.DTOs;
using CraveDistrict.Application.Features.Users.DTOs;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace CraveDistrict.Infrastructure.Identity;

public class IdentityService(UserManager<ApplicationUser> users, ApplicationDbContext db, SymmetricSecurityKey key) : IIdentityService
{
    private static readonly string[] Roles = ["Administrator", "Manager", "Cashier", "Kitchen"];

    public async Task<string?> LoginAsync(LoginRequest request, CancellationToken ct = default)
    {
        var user = await users.FindByEmailAsync(request.Email);
        if (user is null || await users.IsLockedOutAsync(user)) return null;
        if (!await users.CheckPasswordAsync(user, request.Password))
        {
            await users.AccessFailedAsync(user);
            return null;
        }
        await users.ResetAccessFailedCountAsync(user);

        var claims = new List<Claim> { new("sub", user.Id) };
        claims.AddRange((await users.GetRolesAsync(user)).Select(r => new Claim(ClaimTypes.Role, r)));
        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Issuer = "crave-district",
            Audience = "crave-district",
            Expires = DateTime.UtcNow.AddMinutes(30),
            SigningCredentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256)
        });
    }

    public async Task<IReadOnlyList<UserDto>> UsersAsync(CancellationToken ct = default)
    {
        var result = new List<UserDto>();
        foreach (var u in await users.Users.OrderBy(u => u.Email).ToListAsync(ct))
            result.Add(new UserDto(u.Id, u.Email ?? "", string.Join(", ", await users.GetRolesAsync(u)), !await users.IsLockedOutAsync(u)));
        return result;
    }

    public async Task AddUserAsync(UserInput input, CancellationToken ct = default)
    {
        if (!Roles.Contains(input.Role)) throw new ArgumentException("Unknown role.");
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var user = new ApplicationUser { UserName = input.Email, Email = input.Email };
        Check(await users.CreateAsync(user, input.Password));
        Check(await users.AddToRoleAsync(user, input.Role));
        await transaction.CommitAsync(ct);
    }

    // Disabling blocks new logins. An issued token stays valid until it expires (30 minutes).
    public async Task SetUserActiveAsync(string id, bool active, string currentUserId, CancellationToken ct = default)
    {
        if (id == currentUserId) throw new ArgumentException("You cannot disable your own account.");
        var user = await users.FindByIdAsync(id) ?? throw new ArgumentException("User not found.");
        Check(await users.SetLockoutEndDateAsync(user, active ? null : DateTimeOffset.MaxValue));
    }

    private static void Check(IdentityResult r)
    {
        if (!r.Succeeded) throw new ArgumentException(string.Join(" ", r.Errors.Select(e => e.Description)));
    }
}
