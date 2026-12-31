using System.ComponentModel.DataAnnotations;

namespace CraveDistrict.Application.Features.Catalog.Products.DTOs;

public record OptionDto(int Id, string Name, decimal Price);

public record ProductDto(int Id, string Slug, string Name, string Description, string Category,
    bool Featured, decimal StartingPrice, IReadOnlyList<OptionDto> Variants, IReadOnlyList<OptionDto> Addons);

public record ProductInput([Required, StringLength(120)] string Name, [Required, StringLength(40)] string Sku,
    [StringLength(1000)] string? Description, [Required] string Category, bool IsActive, bool IsFeatured,
    [Range(1, 100000)] decimal Price, [Range(1, 100000)] decimal? LargePrice);
