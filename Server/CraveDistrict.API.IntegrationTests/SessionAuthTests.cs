using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using CraveDistrict.Infrastructure.Identity;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace CraveDistrict.API.IntegrationTests;

/// <summary>Refresh-token rotation, logout, revocation and immediate session invalidation.</summary>
public class SessionAuthTests
{
    private const string CookieName = "crave_refresh";
    private const string ProblemJson = "application/problem+json";
    private const string Password = "Initial-Pass-2027!";
    private const string NewPassword = "Changed-Pass-2027!";
    private const string TempPassword = "Temp-Pass-2027!";

    // ----- Fixtures and helpers ---------------------------------------------------------------

    /// <summary>Cookies are handled explicitly (Secure cookies are not stored over the TestServer's http).</summary>
    private static HttpClient NewClient(ApiFactory factory) =>
        factory.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = false });

    private static async Task<(string Id, string Email)> CreateUserAsync(
        ApiFactory factory, string email, string role, string password = Password)
    {
        using var scope = factory.Services.CreateScope();
        var roles = scope.ServiceProvider.GetRequiredService<RoleManager<ApplicationRole>>();
        if (!await roles.RoleExistsAsync(role)) await roles.CreateAsync(new ApplicationRole(role));
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = new ApplicationUser { UserName = email, Email = email };
        var created = await users.CreateAsync(user, password);
        Assert.True(created.Succeeded, string.Join(" ", created.Errors.Select(e => e.Description)));
        var added = await users.AddToRoleAsync(user, role);
        Assert.True(added.Succeeded, string.Join(" ", added.Errors.Select(e => e.Description)));
        return (user.Id, email);
    }

    private static HttpRequestMessage Request(
        HttpMethod method, string url, string? accessToken = null, string? refreshToken = null, object? body = null)
    {
        var request = new HttpRequestMessage(method, url);
        if (accessToken is not null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        if (refreshToken is not null) request.Headers.Add("Cookie", $"{CookieName}={refreshToken}");
        if (body is not null) request.Content = JsonContent.Create(body);
        return request;
    }

    private static Task<HttpResponseMessage> PostJsonAsync(
        HttpClient client, string url, object? body = null, string? accessToken = null, string? refreshToken = null) =>
        client.SendAsync(Request(HttpMethod.Post, url, accessToken, refreshToken, body ?? new { }));

    private static Task<HttpResponseMessage> GetAsync(HttpClient client, string url, string? accessToken = null) =>
        client.SendAsync(Request(HttpMethod.Get, url, accessToken));

    private static string SetCookieHeader(HttpResponseMessage response) =>
        response.Headers.GetValues("Set-Cookie").Single(v => v.StartsWith(CookieName + "=", StringComparison.Ordinal));

    /// <summary>The cookie value, or null when the server cleared the cookie (empty value).</summary>
    private static string? CookieFrom(HttpResponseMessage response)
    {
        var first = SetCookieHeader(response).Split(';')[0];
        var value = first[(CookieName.Length + 1)..];
        return value.Length == 0 ? null : value;
    }

    private static async Task<(string AccessToken, string RefreshToken)> ReadTokensAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Single(json.RootElement.EnumerateObject()); // still { accessToken } only
        var accessToken = json.RootElement.GetProperty("accessToken").GetString()!;
        var cookie = CookieFrom(response);
        Assert.NotNull(cookie);
        return (accessToken, cookie!);
    }

    private static async Task<(string AccessToken, string RefreshToken)> LoginAsync(
        HttpClient client, string email, string password = Password)
    {
        using var response = await client.PostAsJsonAsync("/api/v1/auth/login", new { email, password });
        return await ReadTokensAsync(response);
    }

    private static JsonDocument DecodeJwt(string jwt)
    {
        var segment = jwt.Split('.')[1].Replace('-', '+').Replace('_', '/');
        segment = segment.PadRight(segment.Length + (4 - segment.Length % 4) % 4, '=');
        return JsonDocument.Parse(Convert.FromBase64String(segment));
    }

    private static async Task<List<RefreshToken>> TokensAsync(ApiFactory factory, string userId)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        return await db.RefreshTokens.AsNoTracking().Where(t => t.UserId == userId).OrderBy(t => t.CreatedAt).ToListAsync();
    }

    private static string RoleClaimValue(string jwt)
    {
        using var payload = DecodeJwt(jwt);
        foreach (var key in new[] { ClaimTypes.Role, "role" })
        {
            if (!payload.RootElement.TryGetProperty(key, out var value)) continue;
            return value.ValueKind == JsonValueKind.Array ? value[0].GetString()! : value.GetString()!;
        }
        throw new InvalidOperationException("The token has no role claim.");
    }

    // ----- Login and refresh cookie -----------------------------------------------------------

    [Fact]
    public async Task Login_issues_a_jwt_with_a_security_stamp_and_an_http_only_refresh_cookie()
    {
        await using var factory = new ApiFactory();
        var (userId, email) = await CreateUserAsync(factory, "admin@crave.test", "Administrator");
        using var client = NewClient(factory);
        using var request = Request(HttpMethod.Post, "/api/v1/auth/login", body: new { email, password = Password });
        request.Headers.Add("User-Agent", "CraveDistrictTests/1.0");
        var before = DateTime.UtcNow;

        using var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var (accessToken, refreshToken) = await ReadTokensAsync(response);
        var rows = await TokensAsync(factory, userId);
        var row = Assert.Single(rows);

        // Refresh token: random opaque value, only its SHA-256 hash is stored.
        Assert.Equal(86, refreshToken.Length);
        Assert.Equal(RefreshTokenCodec.Hash(refreshToken), row.TokenHash);
        Assert.False(string.IsNullOrEmpty(row.SecurityStamp));
        Assert.Null(row.RevokedAt);
        Assert.Null(row.ReplacedByTokenHash);
        Assert.NotEqual(Guid.Empty, row.FamilyId);
        Assert.Equal("CraveDistrictTests/1.0", row.DeviceInfo);
        Assert.InRange(row.CreatedAt, before.AddSeconds(-2), DateTime.UtcNow.AddSeconds(2));
        Assert.InRange(row.ExpiresAt - row.CreatedAt,
            TimeSpan.FromDays(7) - TimeSpan.FromSeconds(1), TimeSpan.FromDays(7) + TimeSpan.FromSeconds(1));

        // Cookie attributes: HttpOnly, Secure, SameSite=None (cross-site dev origins), scoped to the auth endpoints.
        var header = SetCookieHeader(response).ToLowerInvariant();
        Assert.Contains("httponly", header);
        Assert.Contains("secure", header);
        Assert.Contains("samesite=none", header);
        Assert.Contains("path=/api/v1/auth", header);
        Assert.Contains("expires=", header);

        // Access token: subject, security stamp matching the account, role and ~30 minute expiry.
        using var payload = DecodeJwt(accessToken);
        Assert.Equal(userId, payload.RootElement.GetProperty("sub").GetString());
        Assert.Equal(row.SecurityStamp, payload.RootElement.GetProperty("stamp").GetString());
        Assert.Equal("Administrator", RoleClaimValue(accessToken));
        var exp = DateTimeOffset.FromUnixTimeSeconds(payload.RootElement.GetProperty("exp").GetInt64());
        Assert.InRange(exp, DateTimeOffset.UtcNow.AddMinutes(29), DateTimeOffset.UtcNow.AddMinutes(31));
    }

    // ----- Refresh rotation -------------------------------------------------------------------

    [Fact]
    public async Task Refresh_rotates_the_cookie_and_returns_a_working_access_token()
    {
        await using var factory = new ApiFactory();
        var (userId, email) = await CreateUserAsync(factory, "cashier@crave.test", "Cashier");
        using var client = NewClient(factory);
        var first = await LoginAsync(client, email);

        using var refreshResponse = await PostJsonAsync(client, "/api/v1/auth/refresh", refreshToken: first.RefreshToken);
        var second = await ReadTokensAsync(refreshResponse);

        Assert.NotEqual(first.RefreshToken, second.RefreshToken);
        Assert.NotEqual(first.AccessToken, second.AccessToken);
        using var orders = await GetAsync(client, "/api/v1/orders", second.AccessToken);
        Assert.Equal(HttpStatusCode.OK, orders.StatusCode);

        var rows = await TokensAsync(factory, userId);
        Assert.Equal(2, rows.Count);
        var oldRow = rows.Single(t => t.TokenHash == RefreshTokenCodec.Hash(first.RefreshToken));
        var newRow = rows.Single(t => t.TokenHash == RefreshTokenCodec.Hash(second.RefreshToken));
        Assert.NotNull(oldRow.RevokedAt);
        Assert.Equal(newRow.TokenHash, oldRow.ReplacedByTokenHash);
        Assert.Equal(oldRow.FamilyId, newRow.FamilyId);
        Assert.Equal(oldRow.SecurityStamp, newRow.SecurityStamp);
        Assert.Null(newRow.RevokedAt);
        Assert.Null(newRow.ReplacedByTokenHash);

        // The rotated cookie keeps working.
        using var thirdResponse = await PostJsonAsync(client, "/api/v1/auth/refresh", refreshToken: second.RefreshToken);
        var third = await ReadTokensAsync(thirdResponse);
        Assert.NotEqual(second.RefreshToken, third.RefreshToken);
        Assert.Equal(3, (await TokensAsync(factory, userId)).Count);
    }

    [Fact]
    public async Task Refresh_without_or_with_an_unknown_cookie_returns_unauthorized()
    {
        await using var factory = new ApiFactory();
        using var client = NewClient(factory);

        using var missing = await client.PostAsJsonAsync("/api/v1/auth/refresh", new { });
        Assert.Equal(HttpStatusCode.Unauthorized, missing.StatusCode);
        Assert.Null(CookieFrom(missing));

        using var unknown = await PostJsonAsync(client, "/api/v1/auth/refresh", refreshToken: "not-a-real-refresh-token");
        Assert.Equal(HttpStatusCode.Unauthorized, unknown.StatusCode);
        Assert.Null(CookieFrom(unknown));
    }

    [Fact]
    public async Task Replaying_a_rotated_refresh_token_revokes_the_whole_family()
    {
        await using var factory = new ApiFactory();
        var (userId, email) = await CreateUserAsync(factory, "replay@crave.test", "Cashier");
        using var client = NewClient(factory);
        var first = await LoginAsync(client, email);
        using var rotated = await PostJsonAsync(client, "/api/v1/auth/refresh", refreshToken: first.RefreshToken);
        var second = await ReadTokensAsync(rotated);

        using var replay = await PostJsonAsync(client, "/api/v1/auth/refresh", refreshToken: first.RefreshToken);
        Assert.Equal(HttpStatusCode.Unauthorized, replay.StatusCode);

        // The legitimate token from the same family is revoked as well.
        using var secondUse = await PostJsonAsync(client, "/api/v1/auth/refresh", refreshToken: second.RefreshToken);
        Assert.Equal(HttpStatusCode.Unauthorized, secondUse.StatusCode);

        var rows = await TokensAsync(factory, userId);
        Assert.Equal(2, rows.Count);
        Assert.All(rows, row => Assert.NotNull(row.RevokedAt));
    }

    [Fact]
    public async Task Expired_refresh_tokens_are_rejected()
    {
        await using var factory = new ImmediateExpiryFactory();
        var (_, email) = await CreateUserAsync(factory, "expired@crave.test", "Cashier");
        using var client = NewClient(factory);
        var tokens = await LoginAsync(client, email);

        using var refresh = await PostJsonAsync(client, "/api/v1/auth/refresh", refreshToken: tokens.RefreshToken);

        Assert.Equal(HttpStatusCode.Unauthorized, refresh.StatusCode);
    }

    // ----- Logout -----------------------------------------------------------------------------

    [Fact]
    public async Task Logout_revokes_the_refresh_token_and_replaying_it_returns_unauthorized()
    {
        await using var factory = new ApiFactory();
        var (userId, email) = await CreateUserAsync(factory, "logout@crave.test", "Cashier");
        using var client = NewClient(factory);
        var tokens = await LoginAsync(client, email);

        using var logout = await PostJsonAsync(client, "/api/v1/auth/logout", refreshToken: tokens.RefreshToken);

        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
        Assert.Null(CookieFrom(logout));
        var row = Assert.Single(await TokensAsync(factory, userId));
        Assert.NotNull(row.RevokedAt);

        // Replaying the logged-out token is rejected (and keeps the family revoked).
        using var replay = await PostJsonAsync(client, "/api/v1/auth/refresh", refreshToken: tokens.RefreshToken);
        Assert.Equal(HttpStatusCode.Unauthorized, replay.StatusCode);

        // Logout is idempotent and anonymous: no cookie or an unknown token still clears the cookie.
        using var anonymous = await client.PostAsJsonAsync("/api/v1/auth/logout", new { });
        Assert.Equal(HttpStatusCode.NoContent, anonymous.StatusCode);
        Assert.Null(CookieFrom(anonymous));
        using var unknown = await PostJsonAsync(client, "/api/v1/auth/logout", refreshToken: "not-a-real-refresh-token");
        Assert.Equal(HttpStatusCode.NoContent, unknown.StatusCode);
    }

    // ----- Disabled, deleted and stamp-changed accounts ---------------------------------------

    [Fact]
    public async Task Disabled_user_loses_access_and_refresh_immediately()
    {
        await using var factory = new ApiFactory();
        var (adminId, adminEmail) = await CreateUserAsync(factory, "admin@crave.test", "Administrator");
        var (targetId, targetEmail) = await CreateUserAsync(factory, "staff@crave.test", "Cashier");
        using var client = NewClient(factory);
        var admin = await LoginAsync(client, adminEmail);
        var target = await LoginAsync(client, targetEmail);

        using var before = await GetAsync(client, "/api/v1/orders", target.AccessToken);
        Assert.Equal(HttpStatusCode.OK, before.StatusCode);

        using var disable = await PostJsonAsync(client, $"/api/v1/admin/users/{targetId}/active/false", accessToken: admin.AccessToken);
        Assert.Equal(HttpStatusCode.NoContent, disable.StatusCode);

        // Existing access token, refresh cookie and a fresh login all fail immediately.
        using var blocked = await GetAsync(client, "/api/v1/orders", target.AccessToken);
        Assert.Equal(HttpStatusCode.Unauthorized, blocked.StatusCode);
        using var refresh = await PostJsonAsync(client, "/api/v1/auth/refresh", refreshToken: target.RefreshToken);
        Assert.Equal(HttpStatusCode.Unauthorized, refresh.StatusCode);
        using var login = await client.PostAsJsonAsync("/api/v1/auth/login", new { email = targetEmail, password = Password });
        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);
        Assert.All(await TokensAsync(factory, targetId), row => Assert.NotNull(row.RevokedAt));

        // Re-enabling lets the user sign in again, but the old access token stays invalid (stamp changed).
        using var enable = await PostJsonAsync(client, $"/api/v1/admin/users/{targetId}/active/true", accessToken: admin.AccessToken);
        Assert.Equal(HttpStatusCode.NoContent, enable.StatusCode);
        using var stillBlocked = await GetAsync(client, "/api/v1/orders", target.AccessToken);
        Assert.Equal(HttpStatusCode.Unauthorized, stillBlocked.StatusCode);

        var again = await LoginAsync(client, targetEmail);
        using var allowed = await GetAsync(client, "/api/v1/orders", again.AccessToken);
        Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);
        Assert.NotEqual(adminId, targetId);
    }

    [Fact]
    public async Task Deleted_user_sessions_are_rejected()
    {
        await using var factory = new ApiFactory();
        var (userId, email) = await CreateUserAsync(factory, "gone@crave.test", "Cashier");
        using var client = NewClient(factory);
        var tokens = await LoginAsync(client, email);

        using (var scope = factory.Services.CreateScope())
        {
            var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = await users.FindByIdAsync(userId);
            Assert.NotNull(user);
            var deleted = await users.DeleteAsync(user!);
            Assert.True(deleted.Succeeded);
        }

        using var access = await GetAsync(client, "/api/v1/orders", tokens.AccessToken);
        Assert.Equal(HttpStatusCode.Unauthorized, access.StatusCode);
        using var refresh = await PostJsonAsync(client, "/api/v1/auth/refresh", refreshToken: tokens.RefreshToken);
        Assert.Equal(HttpStatusCode.Unauthorized, refresh.StatusCode);
    }

    [Fact]
    public async Task Security_stamp_change_ends_access_and_refresh_even_without_explicit_revocation()
    {
        await using var factory = new ApiFactory();
        var (userId, email) = await CreateUserAsync(factory, "stamp@crave.test", "Cashier");
        using var client = NewClient(factory);
        var tokens = await LoginAsync(client, email);

        using (var scope = factory.Services.CreateScope())
        {
            var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = await users.FindByIdAsync(userId);
            Assert.NotNull(user);
            await users.UpdateSecurityStampAsync(user!);
        }

        using var access = await GetAsync(client, "/api/v1/orders", tokens.AccessToken);
        Assert.Equal(HttpStatusCode.Unauthorized, access.StatusCode);
        using var refresh = await PostJsonAsync(client, "/api/v1/auth/refresh", refreshToken: tokens.RefreshToken);
        Assert.Equal(HttpStatusCode.Unauthorized, refresh.StatusCode);
        Assert.All(await TokensAsync(factory, userId), row => Assert.NotNull(row.RevokedAt));
    }

    // ----- Password change and admin reset ----------------------------------------------------

    [Fact]
    public async Task Change_password_rejects_wrong_current_or_weak_passwords()
    {
        await using var factory = new ApiFactory();
        var (_, email) = await CreateUserAsync(factory, "change@crave.test", "Cashier");
        using var client = NewClient(factory);
        var tokens = await LoginAsync(client, email);

        using var anonymous = await PostJsonAsync(client, "/api/v1/auth/change-password",
            new { currentPassword = Password, newPassword = NewPassword });
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);

        using var wrong = await PostJsonAsync(client, "/api/v1/auth/change-password",
            new { currentPassword = "Wrong-Pass-2027!", newPassword = NewPassword }, tokens.AccessToken);
        var wrongBody = await wrong.Content.ReadAsStringAsync();
        Assert.True(wrong.StatusCode == HttpStatusCode.BadRequest, $"wrong status {(int)wrong.StatusCode}: {wrongBody}");
        Assert.Equal(ProblemJson, wrong.Content.Headers.ContentType?.MediaType);
        using (var json = JsonDocument.Parse(wrongBody))
            Assert.Equal("Current password is incorrect.", json.RootElement.GetProperty("detail").GetString());

        using var weak = await PostJsonAsync(client, "/api/v1/auth/change-password",
            new { currentPassword = Password, newPassword = "short" }, tokens.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, weak.StatusCode);
        using (var json = JsonDocument.Parse(await weak.Content.ReadAsStringAsync()))
            Assert.False(string.IsNullOrWhiteSpace(json.RootElement.GetProperty("detail").GetString()));

        using var malformed = await PostJsonAsync(client, "/api/v1/auth/change-password", new { }, tokens.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, malformed.StatusCode);
        Assert.Equal(ProblemJson, malformed.Content.Headers.ContentType?.MediaType);

        // Failed attempts do not end the session.
        using var stillValid = await GetAsync(client, "/api/v1/orders", tokens.AccessToken);
        Assert.Equal(HttpStatusCode.OK, stillValid.StatusCode);
    }

    [Fact]
    public async Task Change_password_ends_every_existing_session()
    {
        await using var factory = new ApiFactory();
        var (userId, email) = await CreateUserAsync(factory, "change-ok@crave.test", "Cashier");
        using var client = NewClient(factory);
        var before = await LoginAsync(client, email);

        using var change = await PostJsonAsync(client, "/api/v1/auth/change-password",
            new { currentPassword = Password, newPassword = NewPassword }, before.AccessToken, before.RefreshToken);
        Assert.Equal(HttpStatusCode.NoContent, change.StatusCode);
        Assert.Null(CookieFrom(change));

        using var oldAccess = await GetAsync(client, "/api/v1/orders", before.AccessToken);
        Assert.Equal(HttpStatusCode.Unauthorized, oldAccess.StatusCode);
        using var oldRefresh = await PostJsonAsync(client, "/api/v1/auth/refresh", refreshToken: before.RefreshToken);
        Assert.Equal(HttpStatusCode.Unauthorized, oldRefresh.StatusCode);
        Assert.All(await TokensAsync(factory, userId), row => Assert.NotNull(row.RevokedAt));

        using var oldPassword = await client.PostAsJsonAsync("/api/v1/auth/login", new { email, password = Password });
        Assert.Equal(HttpStatusCode.Unauthorized, oldPassword.StatusCode);

        var after = await LoginAsync(client, email, NewPassword);
        using var newAccess = await GetAsync(client, "/api/v1/orders", after.AccessToken);
        Assert.Equal(HttpStatusCode.OK, newAccess.StatusCode);

        // The security stamp in the new token differs from the one issued before the change.
        using var oldPayload = DecodeJwt(before.AccessToken);
        using var newPayload = DecodeJwt(after.AccessToken);
        Assert.NotEqual(
            oldPayload.RootElement.GetProperty("stamp").GetString(),
            newPayload.RootElement.GetProperty("stamp").GetString());
    }

    [Fact]
    public async Task Admin_reset_password_sets_a_temporary_password_and_revokes_the_user_sessions()
    {
        await using var factory = new ApiFactory();
        var (_, adminEmail) = await CreateUserAsync(factory, "admin@crave.test", "Administrator");
        var (targetId, targetEmail) = await CreateUserAsync(factory, "target@crave.test", "Cashier");
        using var client = NewClient(factory);
        var admin = await LoginAsync(client, adminEmail);
        var target = await LoginAsync(client, targetEmail);
        var route = $"/api/v1/admin/users/{targetId}/reset-password";

        using var forbidden = await PostJsonAsync(client, route, new { newPassword = TempPassword }, target.AccessToken);
        Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);

        using var weak = await PostJsonAsync(client, route, new { newPassword = "short" }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, weak.StatusCode);
        Assert.Equal(ProblemJson, weak.Content.Headers.ContentType?.MediaType);
        using (var json = JsonDocument.Parse(await weak.Content.ReadAsStringAsync()))
            Assert.False(string.IsNullOrWhiteSpace(json.RootElement.GetProperty("detail").GetString()));

        using var unknownUser = await PostJsonAsync(client, "/api/v1/admin/users/no-such-user/reset-password",
            new { newPassword = TempPassword }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, unknownUser.StatusCode);
        using (var json = JsonDocument.Parse(await unknownUser.Content.ReadAsStringAsync()))
            Assert.Equal("User not found.", json.RootElement.GetProperty("detail").GetString());

        using var reset = await PostJsonAsync(client, route, new { newPassword = TempPassword }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.NoContent, reset.StatusCode);

        using var oldAccess = await GetAsync(client, "/api/v1/orders", target.AccessToken);
        Assert.Equal(HttpStatusCode.Unauthorized, oldAccess.StatusCode);
        using var oldRefresh = await PostJsonAsync(client, "/api/v1/auth/refresh", refreshToken: target.RefreshToken);
        Assert.Equal(HttpStatusCode.Unauthorized, oldRefresh.StatusCode);
        using var oldPassword = await client.PostAsJsonAsync("/api/v1/auth/login", new { email = targetEmail, password = Password });
        Assert.Equal(HttpStatusCode.Unauthorized, oldPassword.StatusCode);

        var temporary = await LoginAsync(client, targetEmail, TempPassword);
        using var allowed = await GetAsync(client, "/api/v1/orders", temporary.AccessToken);
        Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);
        Assert.All(await TokensAsync(factory, targetId),
            row => Assert.True(row.RevokedAt is not null || row.TokenHash == RefreshTokenCodec.Hash(temporary.RefreshToken)));
    }

    // ----- Role changes -----------------------------------------------------------------------

    [Fact]
    public async Task Role_change_revokes_sessions_and_blocks_changing_your_own_role()
    {
        await using var factory = new ApiFactory();
        var (adminId, adminEmail) = await CreateUserAsync(factory, "admin@crave.test", "Administrator");
        var (targetId, targetEmail) = await CreateUserAsync(factory, "promote@crave.test", "Cashier");
        using var client = NewClient(factory);
        var admin = await LoginAsync(client, adminEmail);
        var target = await LoginAsync(client, targetEmail);
        Assert.Equal("Cashier", RoleClaimValue(target.AccessToken));
        using var before = await GetAsync(client, "/api/v1/admin/users", target.AccessToken);
        Assert.Equal(HttpStatusCode.Forbidden, before.StatusCode);

        using var forbidden = await PostJsonAsync(client, $"/api/v1/admin/users/{adminId}/role",
            new { role = "Cashier" }, target.AccessToken);
        Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);

        using var unknownRole = await PostJsonAsync(client, $"/api/v1/admin/users/{targetId}/role",
            new { role = "Superuser" }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, unknownRole.StatusCode);
        using (var json = JsonDocument.Parse(await unknownRole.Content.ReadAsStringAsync()))
            Assert.Equal("Unknown role.", json.RootElement.GetProperty("detail").GetString());

        // "Cashier" exists in this test's role table; the self-change guard must fire before any write.
        using var ownRole = await PostJsonAsync(client, $"/api/v1/admin/users/{adminId}/role",
            new { role = "Cashier" }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, ownRole.StatusCode);
        using (var json = JsonDocument.Parse(await ownRole.Content.ReadAsStringAsync()))
            Assert.Equal("You cannot change your own role.", json.RootElement.GetProperty("detail").GetString());

        using var unknownUser = await PostJsonAsync(client, "/api/v1/admin/users/no-such-user/role",
            new { role = "Manager" }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, unknownUser.StatusCode);

        using var change = await PostJsonAsync(client, $"/api/v1/admin/users/{targetId}/role",
            new { role = "Administrator" }, admin.AccessToken);
        var changeBody = await change.Content.ReadAsStringAsync();
        Assert.True(change.StatusCode == HttpStatusCode.NoContent, $"role change status {(int)change.StatusCode}: {changeBody}");

        // The old token and refresh cookie stop working immediately.
        using var oldAccess = await GetAsync(client, "/api/v1/orders", target.AccessToken);
        Assert.Equal(HttpStatusCode.Unauthorized, oldAccess.StatusCode);
        using var oldRefresh = await PostJsonAsync(client, "/api/v1/auth/refresh", refreshToken: target.RefreshToken);
        Assert.Equal(HttpStatusCode.Unauthorized, oldRefresh.StatusCode);

        // A new login carries the new role.
        var promoted = await LoginAsync(client, targetEmail);
        Assert.Equal("Administrator", RoleClaimValue(promoted.AccessToken));
        using var allowed = await GetAsync(client, "/api/v1/admin/users", promoted.AccessToken);
        Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);

        using var roles = await GetAsync(client, "/api/v1/admin/users", admin.AccessToken);
        using var list = JsonDocument.Parse(await roles.Content.ReadAsStringAsync());
        var targetRow = list.RootElement.EnumerateArray().Single(u => u.GetProperty("id").GetString() == targetId);
        Assert.Equal("Administrator", targetRow.GetProperty("role").GetString());

        // Setting the same role again is a no-op.
        using var same = await PostJsonAsync(client, $"/api/v1/admin/users/{targetId}/role",
            new { role = "Administrator" }, admin.AccessToken);
        Assert.Equal(HttpStatusCode.NoContent, same.StatusCode);
    }

    /// <summary>Factory with an empty refresh lifetime, so every refresh token is already expired.</summary>
    private sealed class ImmediateExpiryFactory : ApiFactory
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);
            builder.UseSetting("Auth:RefreshTokenDays", "0");
        }
    }
}
