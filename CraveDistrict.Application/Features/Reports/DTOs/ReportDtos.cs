namespace CraveDistrict.Application.Features.Reports.DTOs;

public record Slice(string Label, decimal Value);

public record Report(decimal Sales, int Orders, decimal AverageOrder, List<Slice> Daily, List<Slice> Products,
    List<Slice> Categories, List<Slice> Payments);
