using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;

namespace CraveDistrict.API.Filters;

/// <summary>Turns validation and persistence errors from admin actions into ProblemDetails responses.</summary>
public class AdminExceptionFilter : ExceptionFilterAttribute
{
    public override void OnException(ExceptionContext c)
    {
        var (status, detail) = c.Exception switch
        {
            ArgumentException e => (400, e.Message),
            DbUpdateException => (409, "Not saved: duplicate value, or the record changed."),
            _ => (0, "")
        };
        if (status == 0) return;
        c.Result = new ObjectResult(new ProblemDetails { Status = status, Detail = detail }) { StatusCode = status };
        c.ExceptionHandled = true;
    }
}
