namespace CraveDistrict.Application.Common.Interfaces;

/// <summary>Testable source of the current UTC time.</summary>
public interface IDateTimeService
{
    DateTime UtcNow { get; }
}
