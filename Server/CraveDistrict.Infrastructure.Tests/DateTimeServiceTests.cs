using CraveDistrict.Infrastructure.Services;
using Xunit;

namespace CraveDistrict.Infrastructure.Tests;

public class DateTimeServiceTests
{
    [Fact]
    public void UtcNow_returns_utc_time()
    {
        var before = DateTime.UtcNow;
        var now = new DateTimeService().UtcNow;
        var after = DateTime.UtcNow;

        Assert.InRange(now, before.AddSeconds(-1), after.AddSeconds(1));
        Assert.Equal(DateTimeKind.Utc, now.Kind);
    }
}
