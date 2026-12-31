using CraveDistrict.Domain.Entities.Catalog;
using Xunit;

namespace CraveDistrict.Domain.Tests;

public class ProductTests
{
    private static Product New() => new() { Name = "Test", Slug = "test", Sku = "T1" };

    [Fact]
    public void StartingPrice_is_the_cheapest_variant()
    {
        var product = New();
        product.Variants = [new() { Name = "Large", Price = 550 }, new() { Name = "Regular", Price = 450 }];
        Assert.Equal(450, product.StartingPrice());
    }

    [Fact]
    public void StartingPrice_requires_a_variant() =>
        Assert.Throws<InvalidOperationException>(() => New().StartingPrice());
}
