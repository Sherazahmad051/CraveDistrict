using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using CraveDistrict.API.Hubs;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;

namespace CraveDistrict.API.Extensions;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddApiServices(this IServiceCollection services, IConfiguration config, SymmetricSecurityKey signingKey)
    {
        services.AddControllers().AddJsonOptions(o =>
            o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
        services.AddProblemDetails();
        services.AddSignalR();
        // The Angular client calls the API directly with an absolute base URL, so allow its origin.
        var origins = (config.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? ["http://localhost:4200"])
            .Select(o => o.Trim().TrimEnd('/')).Where(o => o.Length > 0).ToArray();
        if (origins.Length == 0) origins = ["http://localhost:4200"];
        services.AddCors(o => o.AddPolicy("Frontend", p =>
            p.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod().AllowCredentials()));
        services.AddEndpointsApiExplorer();
        services.AddSwaggerGen(o =>
        {
            o.SwaggerDoc("v1", new OpenApiInfo
            {
                Title = "Crave District API",
                Version = "v1",
                Description = "Restaurant ordering, POS, kitchen, printing, reports and admin endpoints."
            });
            // Lets you call protected routes from Swagger UI: sign in first, then paste accessToken here.
            o.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
            {
                Name = "Authorization",
                Type = SecuritySchemeType.Http,
                Scheme = "bearer",
                BearerFormat = "JWT",
                In = ParameterLocation.Header,
                Description = "Paste the accessToken returned by POST /api/v1/auth/login."
            });
            o.AddSecurityRequirement(document => new OpenApiSecurityRequirement
            {
                [new OpenApiSecuritySchemeReference("Bearer", document)] = []
            });
        });

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
            o.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuer = "crave-district",
                ValidAudience = "crave-district",
                IssuerSigningKey = signingKey,
                ClockSkew = TimeSpan.FromSeconds(30)
            });
        // WebSockets cannot send headers, so SignalR passes the token in the query for /hubs only.
        services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, o =>
            o.Events = new JwtBearerEvents
            {
                OnMessageReceived = c =>
                {
                    if (c.HttpContext.Request.Path.StartsWithSegments("/hubs")) c.Token = c.Request.Query["access_token"];
                    return Task.CompletedTask;
                }
            });

        services.AddAuthorization();
        services.AddRateLimiter(o =>
        {
            o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            o.AddPolicy("orders", ctx => RateLimitPartition.GetFixedWindowLimiter(
                ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
            o.AddPolicy("login", ctx => RateLimitPartition.GetFixedWindowLimiter(
                ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 5, Window = TimeSpan.FromMinutes(1) }));
        });
        return services;
    }
}
