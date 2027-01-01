namespace CraveDistrict.Application.Features.Kitchen.DTOs;

public record KitchenItem(string Name, string Variant, string Addons, int Quantity);

public record KitchenOrder(string Number, string Status, string Type, string? TableNumber, DateTime CreatedAt, IReadOnlyList<KitchenItem> Items);
