using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using CraveDistrict.Domain.Entities.Discounts;
using CraveDistrict.Domain.Enums;
using Xunit;

namespace CraveDistrict.API.IntegrationTests;

public class NewFeatureEndpointsTests
{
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
}
