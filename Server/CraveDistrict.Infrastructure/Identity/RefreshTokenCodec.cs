using System.Security.Cryptography;
using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace CraveDistrict.Infrastructure.Identity;

/// <summary>Creates opaque refresh tokens and the SHA-256 hash that is stored server-side.</summary>
public static class RefreshTokenCodec
{
    /// <summary>64 random bytes encoded as base64url (86 characters, no padding).</summary>
    public const int TokenBytes = 64;

    public static (string Token, string Hash) Create()
    {
        var token = Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(TokenBytes));
        return (token, Hash(token));
    }

    /// <summary>Lower-case hex SHA-256 of the UTF-8 token, 64 characters.</summary>
    public static string Hash(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token))).ToLowerInvariant();
}
