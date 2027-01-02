using CraveDistrict.Application.Abstractions.Services;
using CraveDistrict.Application.Common;
using CraveDistrict.Application.Features.Billing.Interfaces;
using CraveDistrict.Application.Features.Billing.Services;
using CraveDistrict.Application.Features.Catalog.Categories.Interfaces;
using CraveDistrict.Application.Features.Catalog.Categories.Services;
using CraveDistrict.Application.Features.Catalog.Products.Interfaces;
using CraveDistrict.Application.Features.Catalog.Products.Services;
using CraveDistrict.Application.Features.Customers.Interfaces;
using CraveDistrict.Application.Features.Customers.Services;
using CraveDistrict.Application.Features.Discounts.Interfaces;
using CraveDistrict.Application.Features.Discounts.Services;
using CraveDistrict.Application.Features.Orders.Interfaces;
using CraveDistrict.Application.Features.Orders.Services;
using CraveDistrict.Application.Features.POS.Interfaces;
using CraveDistrict.Application.Features.POS.Services;
using CraveDistrict.Application.Features.Settings.Interfaces;
using CraveDistrict.Application.Features.Settings.Services;
using Microsoft.Extensions.DependencyInjection;

namespace CraveDistrict.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services, PricingSettings pricing, AuthTokenSettings authTokens)
    {
        services.AddSingleton(pricing);
        services.AddSingleton(authTokens);

        services.AddScoped<ICategoryService, CategoryService>();
        services.AddScoped<IProductService, ProductService>();
        services.AddScoped<IOrderService, OrderService>();
        services.AddScoped<IPosService, PosService>();
        services.AddScoped<ISettingsService, SettingsService>();
        services.AddScoped<ICustomerService, CustomerService>();
        services.AddScoped<IDiscountService, DiscountService>();
        services.AddScoped<IBillingService, BillingService>();
        return services;
    }
}
