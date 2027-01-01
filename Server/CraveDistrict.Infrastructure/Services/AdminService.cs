using System.Text.RegularExpressions;
using CraveDistrict.Application.Abstractions.Services;
using CraveDistrict.Application.Features.Catalog.Categories.DTOs;
using CraveDistrict.Application.Features.Catalog.Products.DTOs;
using CraveDistrict.Application.Features.Inventory.DTOs;
using CraveDistrict.Domain.Entities.Catalog;
using CraveDistrict.Domain.Entities.Inventory;
using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.EntityFrameworkCore;

namespace CraveDistrict.Infrastructure.Services;

public class AdminService(ApplicationDbContext db) : IAdminService
{
    private static string Slug(string name) => Regex.Replace(name.ToLowerInvariant(), "[^a-z0-9]+", "-").Trim('-') is { Length: > 0 } s
        ? s : throw new ArgumentException("The name needs English letters or numbers.");

    public async Task<object> ProductsAsync(CancellationToken ct)
    {
        var list = await db.Products.AsNoTracking().Include(p => p.Category).Include(p => p.Variants).OrderBy(p => p.Name).ToListAsync(ct);
        return list.Select(p => new
        {
            p.Id, p.Name, p.Sku, p.Description, Category = p.Category!.Slug, p.IsActive, p.IsFeatured,
            Price = p.Variants.FirstOrDefault(v => v.Name == "Regular")?.Price,
            LargePrice = p.Variants.FirstOrDefault(v => v.Name == "Large")?.Price
        }).ToList();
    }

    public async Task SaveProductAsync(int? id, ProductInput input, CancellationToken ct)
    {
        var category = await db.Categories.FirstOrDefaultAsync(c => c.Slug == input.Category, ct)
            ?? throw new ArgumentException("Choose a category.");
        var product = id is null
            ? new Product { Name = input.Name, Slug = Slug(input.Name), Sku = input.Sku }
            : await db.Products.Include(p => p.Variants).FirstOrDefaultAsync(p => p.Id == id, ct)
              ?? throw new ArgumentException("Product not found.");
        (product.Name, product.Sku, product.Description) = (input.Name.Trim(), input.Sku.Trim(), input.Description ?? "");
        (product.Category, product.IsActive, product.IsFeatured) = (category, input.IsActive, input.IsFeatured);
        SetPrice(product, "Regular", input.Price);
        SetPrice(product, "Large", input.LargePrice);
        if (id is null) db.Products.Add(product);
        await db.SaveChangesAsync(ct);
    }

    private static void SetPrice(Product product, string name, decimal? price)
    {
        var variant = product.Variants.FirstOrDefault(v => v.Name == name);
        if (price is null) { if (variant is not null) product.Variants.Remove(variant); }
        else if (variant is null) product.Variants.Add(new ProductVariant { Name = name, Price = price.Value });
        else variant.Price = price.Value;
    }

    public async Task AddCategoryAsync(CategoryInput input, CancellationToken ct)
    {
        db.Categories.Add(new Category { Name = input.Name.Trim(), Slug = Slug(input.Name), SortOrder = 100 });
        await db.SaveChangesAsync(ct);
    }

    public async Task<object> ItemsAsync(CancellationToken ct)
    {
        var items = await db.InventoryItems.AsNoTracking().OrderBy(i => i.Name).ToListAsync(ct);
        return items.Select(i => new
        {
            i.Id, i.Name, i.Unit, i.Quantity, Low = i.Quantity <= i.ReorderLevel,
            History = i.Transactions.OrderByDescending(t => t.At).Take(5).Select(t => new { t.At, Type = t.Type.ToString(), t.Change, t.Balance, t.Reason })
        }).ToList();
    }

    public async Task AddItemAsync(ItemInput input, CancellationToken ct)
    {
        db.InventoryItems.Add(new InventoryItem { Name = input.Name.Trim(), Unit = input.Unit.Trim(), ReorderLevel = input.ReorderLevel });
        await db.SaveChangesAsync(ct);
    }

    public async Task MoveStockAsync(int id, StockInput input, string userId, CancellationToken ct)
    {
        var item = await db.InventoryItems.FirstOrDefaultAsync(i => i.Id == id, ct) ?? throw new ArgumentException("Item not found.");
        item.Apply(input.Type, input.Amount, input.Reason, userId);
        await db.SaveChangesAsync(ct);
    }
}
