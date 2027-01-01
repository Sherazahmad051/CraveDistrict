namespace CraveDistrict.Application.Common.Models;

/// <summary>A single page of results plus the paging values that produced it.</summary>
public record PagedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int TotalCount);
