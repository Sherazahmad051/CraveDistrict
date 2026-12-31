using CraveDistrict.Application.Features.Catalog.Products.Services;
using CraveDistrict.Domain.Entities.Catalog;
using Xunit;

namespace CraveDistrict.Application.Tests;

public class ProductServiceTests
{
    private static Product Burger()
    {
        var burgers = new Category { Id = 1, Name = "Burgers", Slug = "burgers", SortOrder = 1 };
        return new Product
        {
            Id = 1, Name = "Zinger Burger", Slug = "zinger-burger", Sku = "BRG-001", Category = burgers, CategoryId = 1,
            Description = "Crispy chicken", IsFeatured = true,
            Variants = [new() { Id = 11, Name = "Large", Price = 550 }, new() { Id = 10, Name = "Regular", Price = 450 }],
            Addons = [new() { Id = 100, Name = "Extra Cheese", Price = 80 }]
        };
    }

    [Fact]
    public async Task Product_is_mapped_with_sorted_variants_and_starting_price()
    {
        var service = new ProductService(new FakeProductRepository { Products = [Burger()] });

        var product = await service.ProductAsync("zinger-burger", default);

        Assert.NotNull(product);
        Assert.Equal("burgers", product.Category);
        Assert.Equal(450, product.StartingPrice);
        Assert.Equal(new[] { 10, 11 }, product.Variants.Select(v => v.Id));
        Assert.Equal("Extra Cheese", Assert.Single(product.Addons).Name);
    }

    [Fact]
    public async Task Unknown_slug_returns_null()
    {
        var service = new ProductService(new FakeProductRepository { Products = [Burger()] });
        Assert.Null(await service.ProductAsync("does-not-exist", default));
    }
}
