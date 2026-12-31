using CraveDistrict.Application.Common.Interfaces;

namespace CraveDistrict.Infrastructure.Services;

public class DateTimeService : IDateTimeService
{
    public DateTime UtcNow => DateTime.UtcNow;
}
