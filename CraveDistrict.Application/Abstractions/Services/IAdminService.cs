using CraveDistrict.Application.Features.Catalog.Categories.DTOs;
using CraveDistrict.Application.Features.Catalog.Products.DTOs;
using CraveDistrict.Application.Features.Inventory.DTOs;

namespace CraveDistrict.Application.Abstractions.Services;

/// <summary>Back-office catalogue and inventory use cases. Staff accounts live in IIdentityService.</summary>
public interface IAdminService
{
    Task<object> ProductsAsync(CancellationToken ct);
    Task SaveProductAsync(int? id, ProductInput input, CancellationToken ct);
    Task AddCategoryAsync(CategoryInput input, CancellationToken ct);
    Task<object> ItemsAsync(CancellationToken ct);
    Task AddItemAsync(ItemInput input, CancellationToken ct);
    Task MoveStockAsync(int id, StockInput input, string userId, CancellationToken ct);
}
