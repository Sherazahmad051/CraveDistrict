using System.Net;
using System.Text.Json;
using CraveDistrict.Domain.Entities.Catalog;
using Xunit;

namespace CraveDistrict.API.IntegrationTests;

public class PublicEndpointsTests
{
    [Fact]
    public async Task Categories_are_public_and_in_sort_order()
    {
        await using var factory = new ApiFactory();
        await factory.SeedAsync(db => db.Categories.AddRange(
            new Category { Name = "Drinks", Slug = "drinks", SortOrder = 2 },
            new Category { Name = "Burgers", Slug = "burgers", SortOrder = 1 }));
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/categories");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var items = json.RootElement.EnumerateArray().ToList();
        Assert.Equal(2, items.Count);
        Assert.Equal("burgers", items[0].GetProperty("slug").GetString());
        Assert.Equal("Burgers", items[0].GetProperty("name").GetString());
    }

    [Fact]
    public async Task Active_products_are_public_and_mapped()
    {
        await using var factory = new ApiFactory();
        await factory.SeedAsync(db =>
        {
            var burgers = new Category { Name = "Burgers", Slug = "burgers", SortOrder = 1 };
            db.Categories.Add(burgers);
            db.Products.Add(new Product
            {
                Name = "Zinger Burger", Slug = "zinger-burger", Sku = "BRG-001", Category = burgers,
                IsFeatured = true, Description = "Crispy chicken",
                Variants = [new() { Name = "Large", Price = 550 }, new() { Name = "Regular", Price = 450 }],
                Addons = [new() { Name = "Extra Cheese", Price = 80 }]
            });
        });
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/products");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var product = Assert.Single(json.RootElement.EnumerateArray());
        Assert.Equal("zinger-burger", product.GetProperty("slug").GetString());
        Assert.Equal("burgers", product.GetProperty("category").GetString());
        Assert.Equal(450, product.GetProperty("startingPrice").GetDecimal());
    }

    [Fact]
    public async Task Admin_products_need_a_staff_login()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/admin/products");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Unknown_tracking_token_returns_not_found()
    {
        await using var factory = new ApiFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/tracking/CD-NOPE?token=wrong");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
