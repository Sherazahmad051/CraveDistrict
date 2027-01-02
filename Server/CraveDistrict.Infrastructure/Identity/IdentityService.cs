using System.Security.Claims;
using CraveDistrict.Application.Common;
using CraveDistrict.Application.Common.Interfaces;
using CraveDistrict.Application.Features.Authentication.DTOs;
using CraveDistrict.Application.Features.Users.DTOs;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace CraveDistrict.Infrastructure.Identity;

public class IdentityService(
    UserManager<ApplicationUser> users,
    ApplicationDbContext db,
    SymmetricSecurityKey key,
    AuthTokenSettings tokenSettings,
    IDateTimeService clock) : IIdentityService
{
    private static readonly string[] Roles = ["Administrator", "Manager", "Cashier", "Kitchen"];

    public async Task<AuthTokens?> LoginAsync(LoginRequest request, string? deviceInfo = null, CancellationToken ct = default)
    {
        var user = await users.FindByEmailAsync(request.Email);
        if (user is null || await users.IsLockedOutAsync(user)) return null;
        if (!await users.CheckPasswordAsync(user, request.Password))
        {
            await users.AccessFailedAsync(user);
            return null;
        }
        await users.ResetAccessFailedCountAsync(user);
        await EnsureSecurityStampAsync(user);

        var now = clock.UtcNow;
        var accessToken = await CreateAccessTokenAsync(user);
        var (refreshToken, hash) = RefreshTokenCodec.Create();
        var expiresAt = now.Add(tokenSettings.RefreshTokenLifetime);
        db.RefreshTokens.Add(new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            TokenHash = hash,
            FamilyId = Guid.NewGuid(),
            CreatedAt = now,
            ExpiresAt = expiresAt,
            SecurityStamp = user.SecurityStamp,
            DeviceInfo = Device(deviceInfo),
        });
        await db.SaveChangesAsync(ct);
        return new AuthTokens(accessToken, refreshToken, expiresAt);
    }

    public async Task<AuthTokens?> RefreshAsync(string? refreshToken, string? deviceInfo = null, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(refreshToken)) return null;
        var hash = RefreshTokenCodec.Hash(refreshToken);
        var now = clock.UtcNow;
        var row = await db.RefreshTokens.SingleOrDefaultAsync(t => t.TokenHash == hash, ct);
        if (row is null) return null;

        if (row.RevokedAt is not null)
        {
            // A rotated or logged-out token came back: treat it as stolen and end the whole family.
            await RevokeFamilyAsync(row.FamilyId, now, ct);
            return null;
        }
        if (row.ExpiresAt <= now) return null;

        var user = await users.FindByIdAsync(row.UserId);
        if (user is null || await users.IsLockedOutAsync(user) || !StampMatches(user, row.SecurityStamp))
        {
            await RevokeFamilyAsync(row.FamilyId, now, ct);
            return null;
        }
        await EnsureSecurityStampAsync(user);

        var accessToken = await CreateAccessTokenAsync(user);
        var (newToken, newHash) = RefreshTokenCodec.Create();
        var expiresAt = now.Add(tokenSettings.RefreshTokenLifetime);
        row.RevokedAt = now;
        row.ReplacedByTokenHash = newHash;
        db.RefreshTokens.Add(new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = row.UserId,
            TokenHash = newHash,
            FamilyId = row.FamilyId,
            CreatedAt = now,
            ExpiresAt = expiresAt,
            SecurityStamp = user.SecurityStamp,
            DeviceInfo = Device(deviceInfo) ?? row.DeviceInfo,
        });
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            // Another request rotated this token first (possible theft): revoke everything in the family.
            db.ChangeTracker.Clear();
            await RevokeFamilyAsync(row.FamilyId, now, ct);
            return null;
        }
        return new AuthTokens(accessToken, newToken, expiresAt);
    }

    public async Task LogoutAsync(string? refreshToken, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(refreshToken)) return;
        var hash = RefreshTokenCodec.Hash(refreshToken);
        var familyId = await db.RefreshTokens.AsNoTracking()
            .Where(t => t.TokenHash == hash)
            .Select(t => (Guid?)t.FamilyId)
            .SingleOrDefaultAsync(ct);
        if (familyId is not null) await RevokeFamilyAsync(familyId.Value, clock.UtcNow, ct);
    }

    public async Task<bool> IsSessionValidAsync(string userId, string? securityStamp, CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(userId) || string.IsNullOrEmpty(securityStamp)) return false;
        var user = await users.FindByIdAsync(userId);
        if (user is null || !string.Equals(user.SecurityStamp, securityStamp, StringComparison.Ordinal)) return false;
        // Disabled accounts are stored as locked out until the end of time; temporary lockouts also end access.
        return !await users.IsLockedOutAsync(user);
    }

    public async Task ChangePasswordAsync(string userId, ChangePasswordRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.CurrentPassword) || string.IsNullOrWhiteSpace(request.NewPassword))
            throw new ArgumentException("Current and new passwords are required.");
        var user = await users.FindByIdAsync(userId) ?? throw new ArgumentException("User not found.");
        var result = await users.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!result.Succeeded)
        {
            // ChangePasswordAsync already stored a new security stamp when the password was changed.
            var mismatch = result.Errors.Any(e => e.Code == nameof(IdentityErrorDescriber.PasswordMismatch));
            throw new ArgumentException(mismatch
                ? "Current password is incorrect."
                : string.Join(" ", result.Errors.Select(e => e.Description)));
        }
        Check(await users.UpdateSecurityStampAsync(user));
        await RevokeAllForUserAsync(userId, clock.UtcNow, ct);
    }

    public async Task ResetPasswordAsync(string id, ResetPasswordRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.NewPassword)) throw new ArgumentException("A new password is required.");
        var user = await users.FindByIdAsync(id) ?? throw new ArgumentException("User not found.");
        var token = await users.GeneratePasswordResetTokenAsync(user);
        // ResetPasswordAsync validates the password policy and stores a new security stamp.
        var result = await users.ResetPasswordAsync(user, token, request.NewPassword);
        if (!result.Succeeded) throw new ArgumentException(string.Join(" ", result.Errors.Select(e => e.Description)));
        await RevokeAllForUserAsync(id, clock.UtcNow, ct);
    }

    public async Task SetUserRoleAsync(string id, string role, string currentUserId, CancellationToken ct = default)
    {
        if (!Roles.Contains(role) || !await db.Roles.AnyAsync(r => r.Name == role, ct))
            throw new ArgumentException("Unknown role.");
        if (id == currentUserId) throw new ArgumentException("You cannot change your own role.");
        var user = await users.FindByIdAsync(id) ?? throw new ArgumentException("User not found.");
        var current = await users.GetRolesAsync(user);
        if (current.Count == 1 && current[0] == role) return;

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        if (current.Count > 0) Check(await users.RemoveFromRolesAsync(user, current));
        Check(await users.AddToRoleAsync(user, role));
        // Role claims live inside access tokens, so a stamp change forces every device to sign in again.
        Check(await users.UpdateSecurityStampAsync(user));
        await transaction.CommitAsync(ct);
        await RevokeAllForUserAsync(id, clock.UtcNow, ct);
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

    // Disabling ends access immediately: refresh tokens are revoked and the security stamp changes so
    // already-issued access tokens fail validation on their next request.
    public async Task SetUserActiveAsync(string id, bool active, string currentUserId, CancellationToken ct = default)
    {
        if (id == currentUserId) throw new ArgumentException("You cannot disable your own account.");
        var user = await users.FindByIdAsync(id) ?? throw new ArgumentException("User not found.");
        if (active)
        {
            Check(await users.SetLockoutEndDateAsync(user, null));
            Check(await users.ResetAccessFailedCountAsync(user));
            return;
        }
        Check(await users.SetLockoutEndDateAsync(user, DateTimeOffset.MaxValue));
        Check(await users.UpdateSecurityStampAsync(user));
        await RevokeAllForUserAsync(id, clock.UtcNow, ct);
    }

    private async Task<string> CreateAccessTokenAsync(ApplicationUser user)
    {
        var claims = new List<Claim>
        {
            new("sub", user.Id),
            // Unique token id so two tokens issued in the same second never look identical.
            new("jti", Guid.NewGuid().ToString("N")),
            new("stamp", user.SecurityStamp ?? ""),
        };
        claims.AddRange((await users.GetRolesAsync(user)).Select(r => new Claim(ClaimTypes.Role, r)));
        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Issuer = "crave-district",
            Audience = "crave-district",
            Expires = clock.UtcNow.Add(tokenSettings.AccessTokenLifetime),
            SigningCredentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256)
        });
    }

    private async Task EnsureSecurityStampAsync(ApplicationUser user)
    {
        if (string.IsNullOrEmpty(user.SecurityStamp)) Check(await users.UpdateSecurityStampAsync(user));
    }

    private static bool StampMatches(ApplicationUser user, string? stamp) =>
        !string.IsNullOrEmpty(stamp) && string.Equals(user.SecurityStamp, stamp, StringComparison.Ordinal);

    private async Task RevokeFamilyAsync(Guid familyId, DateTime now, CancellationToken ct)
    {
        // Use ExecuteUpdateAsync to avoid concurrency issues with concurrent refresh attempts.
        // This performs a bulk update directly in the database without loading entities.
        try
        {
            await db.RefreshTokens
                .Where(t => t.FamilyId == familyId && t.RevokedAt == null)
                .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, now), ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            // If a concurrency exception still occurs (unlikely with ExecuteUpdateAsync),
            // it's safe to ignore: the tokens are being revoked anyway.
        }
    }

    private async Task RevokeAllForUserAsync(string userId, DateTime now, CancellationToken ct)
    {
        // Use ExecuteUpdateAsync to avoid concurrency issues.
        // This performs a bulk update directly in the database without loading entities.
        await db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, now), ct);
    }

    private static string? Device(string? deviceInfo)
    {
        if (string.IsNullOrWhiteSpace(deviceInfo)) return null;
        var trimmed = deviceInfo.Trim();
        return trimmed.Length <= 200 ? trimmed : trimmed[..200];
    }

    private static void Check(IdentityResult r)
    {
        if (!r.Succeeded) throw new ArgumentException(string.Join(" ", r.Errors.Select(e => e.Description)));
    }
}
