using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Application.Abstractions.Services;
using CraveDistrict.Application.Common.Interfaces;
using CraveDistrict.Application.Features.Kitchen.Interfaces;
using CraveDistrict.Application.Features.Reports.Interfaces;
using CraveDistrict.Infrastructure.Identity;
using CraveDistrict.Infrastructure.Persistence.Context;
using CraveDistrict.Infrastructure.Persistence.Repositories;
using CraveDistrict.Infrastructure.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;

namespace CraveDistrict.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, string connectionString, SymmetricSecurityKey signingKey)
    {
        services.AddDbContext<ApplicationDbContext>(o => o.UseSqlServer(connectionString));
        services.AddScoped<IUnitOfWork>(sp => sp.GetRequiredService<ApplicationDbContext>());

        services.AddIdentityCore<ApplicationUser>(o =>
            {
                o.Password.RequiredLength = 10;
                o.User.RequireUniqueEmail = true;
            })
            .AddRoles<ApplicationRole>()
            .AddEntityFrameworkStores<ApplicationDbContext>()
            .AddDefaultTokenProviders();
        // Reset-password tokens are protected with ASP.NET Core Data Protection.
        services.AddDataProtection();

        services.AddHttpContextAccessor();
        services.AddSingleton(signingKey);

        // Persistence adapters for the ports declared in Application.
        services.AddScoped<ICategoryRepository, CategoryRepository>();
        services.AddScoped<IProductRepository, ProductRepository>();
        services.AddScoped<IOrderRepository, OrderRepository>();
        services.AddScoped<ICustomerRepository, CustomerRepository>();
        services.AddScoped<IRestaurantSettingRepository, RestaurantSettingRepository>();
        services.AddScoped<IDiscountRepository, DiscountRepository>();
        services.AddScoped<IAdminService, AdminService>();
        services.AddScoped<IKitchenQuery, KitchenQuery>();
        services.AddScoped<IReportQuery, ReportQuery>();
        services.AddScoped<IIdentityService, IdentityService>();
        services.AddScoped<ICurrentUserService, CurrentUserService>();
        services.AddScoped<IDateTimeService, DateTimeService>();
        services.AddScoped<IFileStorageService, FileStorageService>();
        return services;
    }
}
