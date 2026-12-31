using CraveDistrict.Application.Features.Kitchen.DTOs;

namespace CraveDistrict.Application.Features.Kitchen.Interfaces;

public interface IKitchenQuery
{
    Task<IReadOnlyList<KitchenOrder>> ActiveAsync(CancellationToken ct);
}
