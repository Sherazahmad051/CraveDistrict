using CraveDistrict.Application.Features.Reports.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CraveDistrict.API.Controllers;

[ApiController, Route("api/v1/reports"), Authorize(Roles = "Administrator,Manager")]
public class ReportsController(IReportQuery reports) : ControllerBase
{
    [HttpGet("summary")]
    public async Task<IActionResult> Summary(DateOnly from, DateOnly to, CancellationToken ct) =>
        to < from || to.DayNumber - from.DayNumber > 92
            ? Problem("Choose a range of up to 93 days.", statusCode: 400)
            : Ok(await reports.GetAsync(from, to, ct));
}
