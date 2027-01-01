using CraveDistrict.Domain.Common;

namespace CraveDistrict.Domain.Entities.Kitchen;

/// <summary>Kitchen ticket timings. The current kitchen board reads active orders directly.</summary>
public class KitchenTicket : BaseEntity
{
    public int OrderId { get; set; }
    public required string Number { get; set; }
    public DateTime? AcceptedAt { get; set; }
    public DateTime? ReadyAt { get; set; }
}
