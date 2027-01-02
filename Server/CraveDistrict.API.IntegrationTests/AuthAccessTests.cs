using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace CraveDistrict.API.IntegrationTests;

/// <summary>Baseline access-control and request-validation checks against the real API pipeline.</summary>
public class AuthAccessTests
{
    private const string ProblemJson = "application/problem+json";

    private static string TokenFor(params string[] roles)
    {
        var claims = new List<Claim> { new("sub", "integration-test-user") };
        claims.AddRange(roles.Select(role => new Claim(ClaimTypes.Role, role)));
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(ApiFactory.JwtKey));
        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Issuer = "crave-district",
            Audience = "crave-district",
            Expires = DateTime.UtcNow.AddMinutes(5),
            SigningCredentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256),
        });
    }

    private static HttpClient SignedIn(ApiFactory factory, params string[] roles)
    {
        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", TokenFor(roles));
        return client;
    }

    private static StringContent Json(string body) => new(body, Encoding.UTF8, "application/json");

    // ----- Authentication and RBAC -------------------------------------------------------------

    [Theory]
    [InlineData("GET", "/api/v1/orders")]
    [InlineData("POST", "/api/v1/orders/CD-NOPE/status/Preparing")]
    [InlineData("POST", "/api/v1/pos/orders")]
    [InlineData("POST", "/api/v1/pos/orders/CD-NOPE/payment")]
    [InlineData("GET", "/api/v1/kitchen/orders")]
    [InlineData("GET", "/api/v1/print/receipt/CD-NOPE")]
    [InlineData("GET", "/api/v1/print/kot/CD-NOPE")]
    [InlineData("GET", "/api/v1/reports/summary?from=2027-01-01&to=2027-01-02")]
    [InlineData("GET", "/api/v1/billing/orders/CD-NOPE")]
    [InlineData("GET", "/api/v1/admin/users")]
    [InlineData("POST", "/api/v1/admin/users")]
    [InlineData("POST", "/api/v1/admin/users/some-user/active/false")]
    [InlineData("POST", "/api/v1/admin/users/some-user/reset-password")]
    [InlineData("POST", "/api/v1/admin/users/some-user/role")]
    [InlineData("POST", "/api/v1/auth/change-password")]
    [InlineData("GET", "/api/v1/admin/inventory")]
    [InlineData("POST", "/api/v1/admin/inventory")]
    [InlineData("GET", "/api/v1/admin/customers")]
    [InlineData("GET", "/api/v1/admin/discounts")]
    [InlineData("POST", "/api/v1/admin/discounts")]
    [InlineData("GET", "/api/v1/admin/products")]
    [InlineData("POST", "/api/v1/admin/products")]
    [InlineData("PUT", "/api/v1/admin/products/1")]
    [InlineData("POST", "/api/v1/admin/categories")]
    [InlineData("PUT", "/api/v1/admin/settings")]
    public async Task Staff_routes_reject_anonymous_requests(string method, string route)
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(new HttpMethod(method), route);
        if (method is "POST" or "PUT") request.Content = JsonContent.Create(new { });

        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Garbage_bearer_token_is_rejected()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "not-a-real-token");

        var response = await client.GetAsync("/api/v1/orders");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData("Cashier", "GET", "/api/v1/admin/users")]
    [InlineData("Cashier", "POST", "/api/v1/admin/users")]
    [InlineData("Cashier", "POST", "/api/v1/admin/users/some-user/reset-password")]
    [InlineData("Cashier", "POST", "/api/v1/admin/users/some-user/role")]
    [InlineData("Cashier", "GET", "/api/v1/admin/products")]
    [InlineData("Cashier", "POST", "/api/v1/admin/products")]
    [InlineData("Cashier", "PUT", "/api/v1/admin/products/1")]
    [InlineData("Cashier", "GET", "/api/v1/admin/inventory")]
    [InlineData("Cashier", "GET", "/api/v1/admin/customers")]
    [InlineData("Cashier", "GET", "/api/v1/admin/discounts")]
    [InlineData("Cashier", "POST", "/api/v1/admin/discounts")]
    [InlineData("Cashier", "POST", "/api/v1/admin/categories")]
    [InlineData("Cashier", "PUT", "/api/v1/admin/settings")]
    [InlineData("Cashier", "GET", "/api/v1/kitchen/orders")]
    [InlineData("Cashier", "GET", "/api/v1/reports/summary?from=2027-01-01&to=2027-01-02")]
    [InlineData("Kitchen", "POST", "/api/v1/pos/orders")]
    [InlineData("Kitchen", "POST", "/api/v1/pos/orders/CD-NOPE/payment")]
    [InlineData("Kitchen", "GET", "/api/v1/billing/orders/CD-NOPE")]
    [InlineData("Kitchen", "GET", "/api/v1/print/receipt/CD-NOPE")]
    [InlineData("Kitchen", "GET", "/api/v1/admin/products")]
    [InlineData("Kitchen", "GET", "/api/v1/reports/summary?from=2027-01-01&to=2027-01-02")]
    [InlineData("Manager", "GET", "/api/v1/admin/users")]
    [InlineData("Manager", "POST", "/api/v1/admin/users")]
    [InlineData("Manager", "POST", "/api/v1/admin/users/some-user/reset-password")]
    [InlineData("Manager", "POST", "/api/v1/admin/users/some-user/role")]
    [InlineData("Manager", "PUT", "/api/v1/admin/settings")]
    public async Task Roles_outside_the_policy_are_forbidden(string role, string method, string route)
    {
        await using var factory = new ApiFactory();
        using var client = SignedIn(factory, role);
        using var request = new HttpRequestMessage(new HttpMethod(method), route);
        if (method is "POST" or "PUT") request.Content = JsonContent.Create(new { });

        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Theory]
    [InlineData("Cashier", "GET", "/api/v1/orders", HttpStatusCode.OK)]
    [InlineData("Cashier", "GET", "/api/v1/billing/orders/CD-NOPE", HttpStatusCode.NotFound)]
    [InlineData("Cashier", "GET", "/api/v1/print/receipt/CD-NOPE", HttpStatusCode.NotFound)]
    [InlineData("Cashier", "POST", "/api/v1/orders/CD-NOPE/status/Preparing", HttpStatusCode.NotFound)]
    [InlineData("Kitchen", "GET", "/api/v1/orders", HttpStatusCode.OK)]
    [InlineData("Kitchen", "GET", "/api/v1/kitchen/orders", HttpStatusCode.OK)]
    [InlineData("Kitchen", "GET", "/api/v1/print/kot/CD-NOPE", HttpStatusCode.NotFound)]
    [InlineData("Kitchen", "POST", "/api/v1/orders/CD-NOPE/status/Ready", HttpStatusCode.NotFound)]
    [InlineData("Manager", "GET", "/api/v1/admin/products", HttpStatusCode.OK)]
    [InlineData("Manager", "GET", "/api/v1/admin/customers", HttpStatusCode.OK)]
    [InlineData("Manager", "GET", "/api/v1/admin/discounts", HttpStatusCode.OK)]
    [InlineData("Manager", "GET", "/api/v1/reports/summary?from=2027-01-01&to=2027-01-02", HttpStatusCode.OK)]
    [InlineData("Administrator", "GET", "/api/v1/admin/users", HttpStatusCode.OK)]
    [InlineData("Administrator", "POST", "/api/v1/admin/users/some-user/reset-password", HttpStatusCode.BadRequest)]
    [InlineData("Administrator", "POST", "/api/v1/admin/users/some-user/role", HttpStatusCode.BadRequest)]
    [InlineData("Administrator", "GET", "/api/v1/admin/inventory", HttpStatusCode.OK)]
    [InlineData("Administrator", "GET", "/api/v1/admin/discounts", HttpStatusCode.OK)]
    [InlineData("Administrator", "GET", "/api/v1/reports/summary?from=2027-01-01&to=2027-01-02", HttpStatusCode.OK)]
    public async Task Roles_inside_the_policy_reach_the_endpoint(string role, string method, string route, HttpStatusCode expected)
    {
        await using var factory = new ApiFactory();
        using var client = SignedIn(factory, role);
        using var request = new HttpRequestMessage(new HttpMethod(method), route);
        if (method is "POST" or "PUT") request.Content = JsonContent.Create(new { });

        var response = await client.SendAsync(request);

        Assert.Equal(expected, response.StatusCode);
    }

    // ----- Login and malformed payloads ---------------------------------------------------------

    [Fact]
    public async Task Login_with_unknown_credentials_returns_unauthorized()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/auth/login",
            new { email = "nobody@example.com", password = "Wrong-Password-1!" });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData("{\"email\":\"not-an-email\",\"password\":\"Secret-Password-1!\"}")]
    [InlineData("{}")]
    [InlineData("{\"email\":\"staff@example.com\"}")]
    public async Task Login_with_a_malformed_body_returns_problem_details(string json)
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var response = await client.PostAsync("/api/v1/auth/login", Json(json));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(ProblemJson, response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Order_placement_requires_a_valid_idempotency_key()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        var body = """
            {"name":"Ali","phone":"03001234567","type":"Takeaway","address":null,"tableNumber":null,
             "lines":[{"productId":1,"variantId":1,"addonIds":[],"quantity":1}],"discountCode":null}
            """;

        using var missing = new HttpRequestMessage(HttpMethod.Post, "/api/v1/orders") { Content = Json(body) };
        using var missingResponse = await client.SendAsync(missing);
        Assert.Equal(HttpStatusCode.BadRequest, missingResponse.StatusCode);
        Assert.Equal(ProblemJson, missingResponse.Content.Headers.ContentType?.MediaType);

        using var shortKey = new HttpRequestMessage(HttpMethod.Post, "/api/v1/orders") { Content = Json(body) };
        shortKey.Headers.Add("Idempotency-Key", "too-short");
        using var shortResponse = await client.SendAsync(shortKey);
        Assert.Equal(HttpStatusCode.BadRequest, shortResponse.StatusCode);
        Assert.Equal(ProblemJson, shortResponse.Content.Headers.ContentType?.MediaType);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        Assert.Equal(0, await db.Orders.CountAsync());
    }

    [Theory]
    [InlineData("bad phone", """{"name":"Ali","phone":"12345","type":"Takeaway","lines":[{"productId":1,"variantId":1,"addonIds":[],"quantity":1}]}""")]
    [InlineData("empty lines", """{"name":"Ali","phone":"03001234567","type":"Takeaway","lines":[]}""")]
    [InlineData("missing lines", """{"name":"Ali","phone":"03001234567","type":"Takeaway"}""")]
    [InlineData("zero quantity", """{"name":"Ali","phone":"03001234567","type":"Takeaway","lines":[{"productId":1,"variantId":1,"addonIds":[],"quantity":0}]}""")]
    [InlineData("quantity over 50", """{"name":"Ali","phone":"03001234567","type":"Takeaway","lines":[{"productId":1,"variantId":1,"addonIds":[],"quantity":51}]}""")]
    [InlineData("blank name", """{"name":"","phone":"03001234567","type":"Takeaway","lines":[{"productId":1,"variantId":1,"addonIds":[],"quantity":1}]}""")]
    public async Task Order_placement_rejects_malformed_bodies(string reason, string body)
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/orders") { Content = Json(body) };
        request.Headers.Add("Idempotency-Key", "integration-bad-body-0001");

        var response = await client.SendAsync(request);

        Assert.True(response.StatusCode == HttpStatusCode.BadRequest, $"{reason}: {response.StatusCode}");
        Assert.Equal(ProblemJson, response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Pos_order_requires_a_valid_key_and_body()
    {
        await using var factory = new ApiFactory();
        using var client = SignedIn(factory, "Cashier");
        const string body = """{"type":"Takeaway","tableNumber":null,"lines":[{"productId":1,"variantId":1,"addonIds":[],"quantity":1}],"discountCode":null}""";

        using var missing = new HttpRequestMessage(HttpMethod.Post, "/api/v1/pos/orders") { Content = Json(body) };
        Assert.Equal(HttpStatusCode.BadRequest, (await client.SendAsync(missing)).StatusCode);

        using var shortKey = new HttpRequestMessage(HttpMethod.Post, "/api/v1/pos/orders") { Content = Json(body) };
        shortKey.Headers.Add("Idempotency-Key", "too-short");
        Assert.Equal(HttpStatusCode.BadRequest, (await client.SendAsync(shortKey)).StatusCode);

        using var emptyLines = new HttpRequestMessage(HttpMethod.Post, "/api/v1/pos/orders")
        {
            Content = Json("""{"type":"Takeaway","tableNumber":null,"lines":[]}"""),
        };
        emptyLines.Headers.Add("Idempotency-Key", "integration-pos-bad-0001");
        using var emptyResponse = await client.SendAsync(emptyLines);
        Assert.Equal(HttpStatusCode.BadRequest, emptyResponse.StatusCode);
        Assert.Equal(ProblemJson, emptyResponse.Content.Headers.ContentType?.MediaType);
    }

    [Theory]
    [InlineData("Delivery", "Delivery is not supported at the counter yet.")]
    [InlineData("DineIn", "Enter the table number.")]
    public async Task Pos_order_applies_counter_rules_before_saving(string type, string detail)
    {
        await using var factory = new ApiFactory();
        using var client = SignedIn(factory, "Cashier");
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/pos/orders")
        {
            Content = Json($$"""{"type":"{{type}}","tableNumber":null,"lines":[{"productId":1,"variantId":1,"addonIds":[],"quantity":1}]}"""),
        };
        request.Headers.Add("Idempotency-Key", "integration-pos-rule-0001");

        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(ProblemJson, response.Content.Headers.ContentType?.MediaType);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(detail, json.RootElement.GetProperty("detail").GetString());
    }

    [Fact]
    public async Task Payment_rejects_a_malformed_body_before_looking_up_the_order()
    {
        await using var factory = new ApiFactory();
        using var client = SignedIn(factory, "Cashier");

        var negative = await client.PostAsync("/api/v1/pos/orders/CD-NOPE/payment",
            Json("""{"method":"Cash","tendered":-1}"""));
        Assert.Equal(HttpStatusCode.BadRequest, negative.StatusCode);
        Assert.Equal(ProblemJson, negative.Content.Headers.ContentType?.MediaType);

        var unknownMethod = await client.PostAsync("/api/v1/pos/orders/CD-NOPE/payment",
            Json("""{"method":"Bitcoin","tendered":100}"""));
        Assert.Equal(HttpStatusCode.BadRequest, unknownMethod.StatusCode);
        Assert.Equal(ProblemJson, unknownMethod.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Status_endpoint_rejects_an_unknown_status_name()
    {
        await using var factory = new ApiFactory();
        using var client = SignedIn(factory, "Cashier");

        var response = await client.PostAsync("/api/v1/orders/CD-NOPE/status/Bogus", JsonContent.Create(new { }));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(ProblemJson, response.Content.Headers.ContentType?.MediaType);
    }

    [Theory]
    [InlineData("""{"code":"","subtotal":100}""")]
    [InlineData("""{"code":"SAVE10","subtotal":-1}""")]
    [InlineData("{}")]
    public async Task Promo_validation_rejects_malformed_bodies(string body)
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var response = await client.PostAsync("/api/v1/discounts/validate", Json(body));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(ProblemJson, response.Content.Headers.ContentType?.MediaType);
    }
}
