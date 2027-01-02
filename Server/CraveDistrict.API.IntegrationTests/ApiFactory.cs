using CraveDistrict.Infrastructure.Persistence.Context;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace CraveDistrict.API.IntegrationTests;

/// <summary>Starts the real API pipeline with a private in-memory database (no SQL Server, no seeding).</summary>
public class ApiFactory : WebApplicationFactory<Program>
{
    /// <summary>Throwaway HMAC key for test runs only (48 zero bytes, base64).</summary>
    public static readonly string JwtKey = Convert.ToBase64String(new byte[48]);

    private readonly string _dbName = $"crave-tests-{Guid.NewGuid()}";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        // UseSetting is available while Program.cs is still running (Program reads Jwt:Key before Build).
        builder.UseSetting("Jwt:Key", JwtKey);
        builder.UseSetting("ConnectionStrings:Default", "Server=(localdb)\\mssqllocaldb;Database=CraveDistrictTests;Trusted_Connection=True;");
        builder.UseSetting("Orders:TaxRate", "0");
        builder.UseSetting("Orders:DeliveryFee", "0");
        builder.ConfigureServices(services =>
        {
            // Swap the SQL Server registration from AddInfrastructure for this test's in-memory database.
            services.RemoveAll<DbContextOptions<ApplicationDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<ApplicationDbContext>>();
            // The in-memory store has no transactions; role changes and user creation still call
            // BeginTransactionAsync, so let the in-memory provider ignore them (SQL Server runs them for real).
            services.AddDbContext<ApplicationDbContext>(o => o
                .UseInMemoryDatabase(_dbName)
                .ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning)));
        });
    }

    public async Task SeedAsync(Action<ApplicationDbContext> seed)
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        seed(db);
        await db.SaveChangesAsync();
    }
}
