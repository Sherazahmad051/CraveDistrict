using System.ComponentModel.DataAnnotations;

namespace CraveDistrict.Application.Features.Orders.DTOs;

public record OrderLine(int ProductId, int VariantId, [Required] int[] AddonIds, [Range(1, 50)] int Quantity);
