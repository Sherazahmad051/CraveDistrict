using CraveDistrict.Domain.Exceptions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.WebUtilities;

namespace CraveDistrict.API.Middleware;

/// <summary>Last line of defence: turns unhandled exceptions into ProblemDetails without leaking internals.</summary>
public class GlobalExceptionMiddleware(RequestDelegate next, ILogger<GlobalExceptionMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            logger.LogDebug("Request {Method} {Path} was canceled by the client.", context.Request.Method, context.Request.Path);
            if (!context.Response.HasStarted)
                context.Response.StatusCode = StatusCodes.Status499ClientClosedRequest;
        }
        catch (Exception e) when (context.RequestAborted.IsCancellationRequested)
        {
            // e.g. EF Core wrapping a SQL batch-abort SqlException in InvalidOperationException when the client disconnects.
            logger.LogDebug(e, "Request {Method} {Path} ended after the client canceled the request.", context.Request.Method, context.Request.Path);
            if (!context.Response.HasStarted)
                context.Response.StatusCode = StatusCodes.Status499ClientClosedRequest;
        }
        catch (Exception e)
        {
            logger.LogError(e, "Unhandled error while processing {Method} {Path}", context.Request.Method, context.Request.Path);
            if (context.Response.HasStarted) throw;

            var (status, detail) = e switch
            {
                ArgumentException or DomainException => (StatusCodes.Status400BadRequest, e.Message),
                KeyNotFoundException => (StatusCodes.Status404NotFound, e.Message),
                InvalidOperationException => (StatusCodes.Status409Conflict, e.Message),
                UnauthorizedAccessException => (StatusCodes.Status403Forbidden, "You do not have permission to do that."),
                _ => (StatusCodes.Status500InternalServerError, "An unexpected error occurred.")
            };

            context.Response.Clear();
            context.Response.StatusCode = status;
            // WriteAsJsonAsync sets its own content type unless one is passed explicitly.
            await context.Response.WriteAsJsonAsync(new ProblemDetails
            {
                Status = status,
                Title = ReasonPhrases.GetReasonPhrase(status),
                Detail = detail,
                Instance = context.Request.Path
            }, options: null, contentType: "application/problem+json", cancellationToken: context.RequestAborted);
        }
    }
}
