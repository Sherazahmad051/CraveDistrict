using System.Security.Cryptography;
using System.Text;
using CraveDistrict.Infrastructure.Identity;
using Xunit;

namespace CraveDistrict.Infrastructure.Tests;

public class RefreshTokenCodecTests
{
    [Fact]
    public void Create_returns_a_64_byte_base64url_token_and_its_sha256_hash()
    {
        var (token, hash) = RefreshTokenCodec.Create();

        // 64 random bytes encode to 86 base64url characters without padding.
        Assert.Equal(86, token.Length);
        Assert.DoesNotContain('=', token);
        Assert.DoesNotContain('+', token);
        Assert.DoesNotContain('/', token);
        Assert.Equal(64, hash.Length);
        Assert.Equal(Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token))).ToLowerInvariant(), hash);
        Assert.NotEqual(token, hash);
        Assert.DoesNotContain(token, hash);
    }

    [Fact]
    public void Create_produces_a_different_token_every_time()
    {
        var first = RefreshTokenCodec.Create();
        var second = RefreshTokenCodec.Create();

        Assert.NotEqual(first.Token, second.Token);
        Assert.NotEqual(first.Hash, second.Hash);
    }

    [Fact]
    public void Hash_is_deterministic_and_lower_case_hex()
    {
        const string token = "sample-refresh-token";

        var hash = RefreshTokenCodec.Hash(token);

        Assert.Equal(RefreshTokenCodec.Hash(token), hash);
        Assert.Matches("^[0-9a-f]{64}$", hash);
        Assert.NotEqual(RefreshTokenCodec.Hash(token + "x"), hash);
    }
}
