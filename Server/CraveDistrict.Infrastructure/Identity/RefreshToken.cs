namespace CraveDistrict.Infrastructure.Identity;

/// <summary>
/// One hashed refresh token belonging to a rotation family. The raw token only exists in the client's
/// HttpOnly cookie; rows are never deleted on rotation so replaying an old token can be detected.
/// </summary>
public class RefreshToken
{
    public Guid Id { get; set; }
    public string UserId { get; set; } = "";
    /// <summary>SHA-256 hex digest of the raw token (unique).</summary>
    public string TokenHash { get; set; } = "";
    /// <summary>All tokens chained through rotation share a family; reuse detection revokes the family.</summary>
    public Guid FamilyId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime? RevokedAt { get; set; }
    /// <summary>Hash of the token issued when this one was rotated (or null for the live token).</summary>
    public string? ReplacedByTokenHash { get; set; }
    /// <summary>The account's security stamp when the token was issued; a mismatch ends the family.</summary>
    public string? SecurityStamp { get; set; }
    /// <summary>User-Agent summary of the device that obtained the token (max 200 characters).</summary>
    public string? DeviceInfo { get; set; }
    /// <summary>Optimistic concurrency token so two simultaneous rotations cannot both succeed.</summary>
    public byte[]? RowVersion { get; set; }
}
