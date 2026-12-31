using System.Diagnostics;

namespace CraveDistrict.API.Middleware;

/// <summary>Logs one line per request: method, path (without query string), status and duration.</summary>
public class RequestLoggingMiddleware(RequestDelegate next, ILogger<RequestLoggingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var start = Stopwatch.GetTimestamp();
        try
        {
            await next(context);
        }
        finally
        {
            var elapsed = Stopwatch.GetElapsedTime(start).TotalMilliseconds;
            logger.LogInformation("{Method} {Path} -> {Status} in {Elapsed:0} ms",
                context.Request.Method, context.Request.Path, context.Response.StatusCode, elapsed);
        }
    }
}
