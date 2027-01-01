using CraveDistrict.Domain.Entities.Catalog;
using CraveDistrict.Infrastructure.Identity;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace CraveDistrict.Infrastructure.Persistence.Seed;

public static class DbSeeder
{
    public static async Task SeedAsync(IServiceProvider root, string? email, string? password)
    {
        using var scope = root.CreateScope();
        var services = scope.ServiceProvider;
        var db = services.GetRequiredService<ApplicationDbContext>();
        await db.Database.MigrateAsync();

        var roles = services.GetRequiredService<RoleManager<ApplicationRole>>();
        foreach (var role in new[] { "Administrator", "Manager", "Cashier", "Kitchen" })
            if (!await roles.RoleExistsAsync(role)) Check(await roles.CreateAsync(new ApplicationRole(role)));

        var users = services.GetRequiredService<UserManager<ApplicationUser>>();
        if (email is not null && password is not null && await users.FindByEmailAsync(email) is null)
        {
            var admin = new ApplicationUser { UserName = email, Email = email };
            Check(await users.CreateAsync(admin, password));
            Check(await users.AddToRoleAsync(admin, "Administrator"));
        }

        var order = 2;
        foreach (var (slug, name) in new[] { ("pizza", "Pizza"), ("wraps", "Shawarma & Wraps"), ("sandwiches", "Sandwiches"), ("chicken", "Fried Chicken"), ("sides", "Fries & Sides"), ("snacks", "Snacks"), ("drinks", "Drinks"), ("shakes", "Milkshakes"), ("desserts", "Desserts"), ("deals", "Deals & Combos"), })
        {
            if (!await db.Categories.AnyAsync(c => c.Slug == slug))
                db.Categories.Add(new Category { Slug = slug, Name = name, SortOrder = order });
            order++;
        }
        await db.SaveChangesAsync();

        if (await db.Products.AnyAsync()) return;
        var burgers = await db.Categories.FirstOrDefaultAsync(c => c.Slug == "burgers")
            ?? new Category { Name = "Burgers", Slug = "burgers", SortOrder = 1 };
        db.Products.Add(new Product
        {
            Category = burgers, Name = "Zinger Burger", Slug = "zinger-burger", Sku = "BRG-001",
            Description = "Crispy chicken fillet with lettuce and house sauce.", IsFeatured = true,
            Variants = [new() { Name = "Regular", Price = 450 }, new() { Name = "Large", Price = 550 }],
            Addons = [new() { Name = "Extra Cheese", Price = 80 }, new() { Name = "Extra Patty", Price = 150 }, new() { Name = "Extra Sauce", Price = 30 }]
        });
        await db.SaveChangesAsync();
    }

    private static void Check(IdentityResult result)
    {
        if (!result.Succeeded)
            throw new InvalidOperationException(string.Join(" ", result.Errors.Select(e => e.Description)));
    }
}
