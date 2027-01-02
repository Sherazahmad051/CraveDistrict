using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using CraveDistrict.Domain.Entities.Catalog;
using CraveDistrict.Domain.Entities.Discounts;
using CraveDistrict.Domain.Enums;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace CraveDistrict.API.IntegrationTests;

public class NewFeatureEndpointsTests
{
    private static async Task<(Product Product, ProductVariant Variant)> SeedBurgerAsync(ApiFactory factory)
    {
        var variant = new ProductVariant { Name = "Regular", Price = 450 };
        var product = new Product
        {
            Name = "Zinger Burger", Slug = "zinger-burger", Sku = "BRG-001",
            Category = new Category { Name = "Burgers", Slug = "burgers", SortOrder = 1 },
            Variants = [variant]
        };
        await factory.SeedAsync(db => db.Products.Add(product));
        return (product, variant);
    }

    private static HttpRequestMessage PlaceOrderRequest(string key, int productId, int variantId, string? discountCode)
    {
        var body = new
        {
            name = "Ali", phone = "03001234567", type = "Takeaway",
            lines = new[] { new { productId, variantId, addonIds = Array.Empty<int>(), quantity = 2 } },
            discountCode
        };
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/orders");
        request.Headers.Add("Idempotency-Key", key);
        request.Content = JsonContent.Create(body);
        return request;
    }

    [Fact]
    public async Task Settings_are_public_and_return_defaults_without_a_saved_row()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/settings");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("Crave District", json.RootElement.GetProperty("name").GetString());
        Assert.Equal(80, json.RootElement.GetProperty("receiptWidthMm").GetInt32());
    }

    [Fact]
    public async Task Promo_code_validation_uses_the_database_discount()
    {
        await using var factory = new ApiFactory();
        await factory.SeedAsync(db => db.Discounts.Add(new Discount { Code = "SAVE10", Type = DiscountType.Percentage, Value = 10 }));
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/discounts/validate", new { code = "save10", subtotal = 1000 });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.True(json.RootElement.GetProperty("valid").GetBoolean());
        Assert.Equal(100, json.RootElement.GetProperty("discountAmount").GetDecimal());
        Assert.Equal(900, json.RootElement.GetProperty("newTotal").GetDecimal());
    }

    [Fact]
    public async Task Unknown_promo_code_is_reported_as_invalid()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/discounts/validate", new { code = "NOPE", subtotal = 500 });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.False(json.RootElement.GetProperty("valid").GetBoolean());
    }

    [Theory]
    [InlineData("/api/v1/admin/customers")]
    [InlineData("/api/v1/admin/discounts")]
    [InlineData("/api/v1/billing/orders/CD-NOPE")]
    public async Task New_staff_routes_need_a_staff_login(string route)
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync(route);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Cors_preflight_allows_the_angular_dev_server()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Options, "/api/v1/categories");
        request.Headers.Add("Origin", "http://localhost:4200");
        request.Headers.Add("Access-Control-Request-Method", "GET");

        var response = await client.SendAsync(request);

        Assert.True(response.StatusCode is HttpStatusCode.NoContent or HttpStatusCode.OK);
        Assert.Equal("http://localhost:4200", response.Headers.GetValues("Access-Control-Allow-Origin").Single());
    }

    [Fact]
    public async Task Order_with_a_promo_code_is_priced_on_the_server_and_counts_usage_once()
    {
        await using var factory = new ApiFactory();
        var (product, variant) = await SeedBurgerAsync(factory);
        await factory.SeedAsync(db => db.Discounts.Add(new Discount { Code = "SAVE10", Type = DiscountType.Percentage, Value = 10 }));
        using var client = factory.CreateClient();

        using var request = PlaceOrderRequest("integration-discount-0001", product.Id, variant.Id, "save10");
        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var number = json.RootElement.GetProperty("number").GetString()!;
        var token = json.RootElement.GetProperty("token").GetString()!;
        Assert.Equal(900, json.RootElement.GetProperty("subtotal").GetDecimal());
        Assert.Equal("SAVE10", json.RootElement.GetProperty("discountCode").GetString());
        Assert.Equal(90, json.RootElement.GetProperty("discountAmount").GetDecimal());
        Assert.Equal(810, json.RootElement.GetProperty("total").GetDecimal());

        using var tracking = JsonDocument.Parse(await client.GetStringAsync($"/api/v1/tracking/{number}?token={token}"));
        Assert.Equal(90, tracking.RootElement.GetProperty("discountAmount").GetDecimal());
        Assert.Equal(810, tracking.RootElement.GetProperty("total").GetDecimal());

        // The same key returns the same order and does not consume the code twice.
        using var retry = PlaceOrderRequest("integration-discount-0001", product.Id, variant.Id, "save10");
        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(retry)).StatusCode);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        Assert.Equal(1, (await db.Discounts.SingleAsync()).TimesUsed);
        Assert.Equal(1, await db.Orders.CountAsync());
    }

    [Fact]
    public async Task Quote_returns_server_totals_without_saving_an_order_or_using_the_promo_code()
    {
        await using var factory = new ApiFactory();
        var (product, variant) = await SeedBurgerAsync(factory);
        await factory.SeedAsync(db => db.Discounts.Add(new Discount { Code = "SAVE10", Type = DiscountType.Percentage, Value = 10 }));
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/orders/quote", new
        {
            type = "Delivery",
            lines = new[] { new { productId = product.Id, variantId = variant.Id, addonIds = Array.Empty<int>(), quantity = 2 } },
            discountCode = "save10"
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(900, json.RootElement.GetProperty("subtotal").GetDecimal());
        Assert.Equal("SAVE10", json.RootElement.GetProperty("discountCode").GetString());
        Assert.Equal(90, json.RootElement.GetProperty("discountAmount").GetDecimal());
        Assert.Equal(0, json.RootElement.GetProperty("tax").GetDecimal());
        Assert.Equal(0, json.RootElement.GetProperty("deliveryFee").GetDecimal());
        Assert.Equal(810, json.RootElement.GetProperty("total").GetDecimal());

        using var bad = await client.PostAsJsonAsync("/api/v1/orders/quote", new
        {
            type = "Takeaway",
            lines = new[] { new { productId = product.Id, variantId = variant.Id, addonIds = Array.Empty<int>(), quantity = 1 } },
            discountCode = "NOPE"
        });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        Assert.Equal(0, await db.Orders.CountAsync());
        Assert.Equal(0, (await db.Discounts.SingleAsync()).TimesUsed);
    }

    [Fact]
    public async Task Tracking_returns_items_breakdown_and_status_history()
    {
        await using var factory = new ApiFactory();
        var (product, variant) = await SeedBurgerAsync(factory);
        using var client = factory.CreateClient();

        using var request = PlaceOrderRequest("integration-tracking-0001", product.Id, variant.Id, null);
        var placed = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.OK, placed.StatusCode);
        using var placedJson = JsonDocument.Parse(await placed.Content.ReadAsStringAsync());
        var number = placedJson.RootElement.GetProperty("number").GetString()!;
        var token = placedJson.RootElement.GetProperty("token").GetString()!;

        // Staff confirms the order so the tracking page has a status-history entry to show.
        using var staff = factory.CreateClient();
        staff.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue(
            "Bearer", StaffToken("Administrator"));
        var moved = await staff.PostAsync($"/api/v1/orders/{number}/status/Confirmed", JsonContent.Create(new { }));
        Assert.Equal(HttpStatusCode.NoContent, moved.StatusCode);

        using var tracking = JsonDocument.Parse(await client.GetStringAsync($"/api/v1/tracking/{number}?token={token}"));
        var root = tracking.RootElement;
        Assert.Equal("Confirmed", root.GetProperty("status").GetString());
        Assert.Equal("Takeaway", root.GetProperty("type").GetString());
        Assert.True(root.TryGetProperty("createdAt", out _));
        Assert.Equal(900, root.GetProperty("subtotal").GetDecimal());
        Assert.Equal(900, root.GetProperty("total").GetDecimal());

        var item = root.GetProperty("items").EnumerateArray().Single();
        Assert.Equal("Zinger Burger", item.GetProperty("name").GetString());
        Assert.Equal("Regular", item.GetProperty("variant").GetString());
        Assert.Equal(2, item.GetProperty("quantity").GetInt32());
        Assert.Equal(450, item.GetProperty("unitPrice").GetDecimal());
        Assert.Equal(900, item.GetProperty("lineTotal").GetDecimal());

        var history = root.GetProperty("statusHistory").EnumerateArray().Single();
        Assert.Equal("Confirmed", history.GetProperty("status").GetString());
        Assert.True(history.TryGetProperty("at", out _));

        // A wrong token still gets a 404 and never leaks order details.
        var wrong = await client.GetAsync($"/api/v1/tracking/{number}?token=wrong");
        Assert.Equal(HttpStatusCode.NotFound, wrong.StatusCode);
    }

    private static string StaffToken(params string[] roles)
    {
        var claims = new List<System.Security.Claims.Claim> { new("sub", "integration-test-user") };
        claims.AddRange(roles.Select(role => new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.Role, role)));
        var key = new Microsoft.IdentityModel.Tokens.SymmetricSecurityKey(
            System.Text.Encoding.UTF8.GetBytes(ApiFactory.JwtKey));
        return new Microsoft.IdentityModel.JsonWebTokens.JsonWebTokenHandler().CreateToken(
            new Microsoft.IdentityModel.Tokens.SecurityTokenDescriptor
            {
                Subject = new System.Security.Claims.ClaimsIdentity(claims),
                Issuer = "crave-district",
                Audience = "crave-district",
                Expires = DateTime.UtcNow.AddMinutes(5),
                SigningCredentials = new Microsoft.IdentityModel.Tokens.SigningCredentials(
                    key, Microsoft.IdentityModel.Tokens.SecurityAlgorithms.HmacSha256),
            });
    }

    [Fact]
    public async Task Order_with_an_unknown_promo_code_is_rejected()
    {
        await using var factory = new ApiFactory();
        var (product, variant) = await SeedBurgerAsync(factory);
        using var client = factory.CreateClient();

        using var request = PlaceOrderRequest("integration-discount-0002", product.Id, variant.Id, "NOPE");
        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        Assert.Equal(0, await db.Orders.CountAsync());
    }
}
