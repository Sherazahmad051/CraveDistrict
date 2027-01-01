using System.ComponentModel.DataAnnotations;

namespace CraveDistrict.Application.Features.Catalog.Categories.DTOs;

public record CategoryDto(string Slug, string Name);

public record CategoryInput([Required, StringLength(80)] string Name);
