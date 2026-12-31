using CraveDistrict.Application.Common;
using CraveDistrict.Application.Features.Catalog.Categories.Interfaces;
using CraveDistrict.Application.Features.Catalog.Categories.Services;
using CraveDistrict.Application.Features.Catalog.Products.Interfaces;
using CraveDistrict.Application.Features.Catalog.Products.Services;
using CraveDistrict.Application.Features.Orders.Interfaces;
using CraveDistrict.Application.Features.Orders.Services;
using CraveDistrict.Application.Features.POS.Interfaces;
using CraveDistrict.Application.Features.POS.Services;
using Microsoft.Extensions.DependencyInjection;

namespace CraveDistrict.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services, PricingSettings pricing)
    {
        services.AddSingleton(pricing);

        services.AddScoped<ICategoryService, CategoryService>();
        services.AddScoped<IProductService, ProductService>();
        services.AddScoped<IOrderService, OrderService>();
        services.AddScoped<IPosService, PosService>();
        return services;
    }
}
