using CraveDistrict.Application.Features.Reports.DTOs;

namespace CraveDistrict.Application.Features.Reports.Interfaces;

public interface IReportQuery
{
    Task<Report> GetAsync(DateOnly from, DateOnly to, CancellationToken ct);
}
