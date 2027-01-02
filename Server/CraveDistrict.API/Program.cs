using System.Text;
using CraveDistrict.API.Extensions;
using CraveDistrict.Application;
using CraveDistrict.Application.Common;
using CraveDistrict.Infrastructure;
using CraveDistrict.Infrastructure.Persistence.Seed;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);
string Required(string key) => builder.Configuration[key]
    ?? throw new InvalidOperationException($"Missing setting '{key}'.");

var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(Required("Jwt:Key")));

// Composition root: Application use cases, then Infrastructure adapters.
builder.Services.AddApplication(
    new PricingSettings(
        builder.Configuration.GetValue<decimal>("Orders:TaxRate"),
        builder.Configuration.GetValue<decimal>("Orders:DeliveryFee")),
    new AuthTokenSettings(
        TimeSpan.FromMinutes(builder.Configuration.GetValue("Auth:AccessTokenMinutes", 30d)),
        TimeSpan.FromDays(builder.Configuration.GetValue("Auth:RefreshTokenDays", 7d))));
builder.Services.AddSingleton(new RestaurantProfile(
    builder.Configuration["Restaurant:Name"] ?? "Crave District",
    builder.Configuration["Restaurant:Address"] ?? "",
    builder.Configuration["Restaurant:Phone"] ?? ""));
builder.Services.AddInfrastructure(Required("ConnectionStrings:Default"), signingKey);
builder.Services.AddApiServices(builder.Configuration, signingKey);

var app = builder.Build();
app.UseApiPipeline();

if (app.Environment.IsDevelopment())
    await DbSeeder.SeedAsync(app.Services, app.Configuration["Seed:Email"], app.Configuration["Seed:Password"]);

app.Run();

public partial class Program;
