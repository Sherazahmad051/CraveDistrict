using System.ComponentModel.DataAnnotations;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Application.Features.Inventory.DTOs;

public record ItemInput([Required, StringLength(80)] string Name, [Required, StringLength(10)] string Unit, [Range(0, 100000)] decimal ReorderLevel);

public record StockInput(StockType Type, [Range(0, 100000)] decimal Amount, [Required, StringLength(200)] string Reason);
