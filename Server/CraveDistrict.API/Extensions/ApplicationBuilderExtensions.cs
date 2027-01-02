using CraveDistrict.API.Hubs;
using CraveDistrict.API.Middleware;
using Microsoft.AspNetCore.SignalR;

namespace CraveDistrict.API.Extensions;

public static class ApplicationBuilderExtensions
{
    public static WebApplication UseApiPipeline(this WebApplication app)
    {
        // UseExceptionHandler must sit outside GlobalExceptionMiddleware: whichever catches first wins,
        // and the built-in handler would turn ArgumentException validation errors into a generic 500.
        app.UseExceptionHandler();
        app.UseMiddleware<GlobalExceptionMiddleware>();
        app.UseHttpsRedirection();
        app.UseCors("Frontend");
        if (app.Environment.IsDevelopment())
        {
            app.UseSwagger();
            app.UseSwaggerUI(o =>
            {
                o.SwaggerEndpoint("/swagger/v1/swagger.json", "Crave District API v1");
                o.RoutePrefix = "swagger";
            });
        }
        app.UseMiddleware<RequestLoggingMiddleware>();
        app.UseAuthentication();
        app.UseAuthorization();
        app.UseRateLimiter();
        // Tell staff screens to reload, only after an order change has been saved.
        app.Use(async (context, next) =>
        {
            await next();
            var path = context.Request.Path;
            // A quote is a read-only preview: do not tell kitchen/admin screens that an order changed.
            var isQuote = path.StartsWithSegments("/api/v1/orders/quote");
            if (HttpMethods.IsPost(context.Request.Method) && context.Response.StatusCode < 300 && !isQuote &&
                (path.StartsWithSegments("/api/v1/orders") || path.StartsWithSegments("/api/v1/pos")))
                await context.RequestServices.GetRequiredService<IHubContext<OrderHub>>().Clients.All.SendAsync("OrdersChanged");
        });
        app.MapControllers();
        app.MapHub<OrderHub>("/hubs/orders");
        return app;
    }
}
