using CraveDistrict.Application.Abstractions.Repositories;
using CraveDistrict.Application.Common.Interfaces;
using CraveDistrict.Application.Features.Discounts.DTOs;
using CraveDistrict.Application.Features.Discounts.Interfaces;
using CraveDistrict.Domain.Entities.Discounts;
using CraveDistrict.Domain.Enums;

namespace CraveDistrict.Application.Features.Discounts.Services;

public class DiscountService(IDiscountRepository discounts, IUnitOfWork unitOfWork, IDateTimeService clock) : IDiscountService
{
    public async Task<IReadOnlyList<DiscountDto>> ListAsync(CancellationToken ct = default) =>
        (await discounts.ListAsync(ct)).Select(Map).ToList();

    public async Task AddAsync(DiscountInput input, CancellationToken ct = default)
    {
        var code = Normalize(input.Code);
        Validate(input, code);
        if (await discounts.GetByCodeAsync(code, ct) is not null)
            throw new ArgumentException("A discount with this code already exists.");
        discounts.Add(new Discount
        {
            Code = code, Type = input.Type, Value = input.Value,
            ValidFrom = input.ValidFrom, ValidTo = input.ValidTo,
            MinOrder = input.MinOrder, UsageLimit = input.UsageLimit
        });
        await unitOfWork.SaveChangesAsync(ct);
    }

    public async Task UpdateAsync(int id, DiscountInput input, CancellationToken ct = default)
    {
        var discount = await discounts.GetByIdAsync(id, ct) ?? throw new ArgumentException("Discount not found.");
        var code = Normalize(input.Code);
        Validate(input, code);
        if (await discounts.GetByCodeAsync(code, ct) is { } existing && existing.Id != id)
            throw new ArgumentException("A discount with this code already exists.");
        (discount.Code, discount.Type, discount.Value) = (code, input.Type, input.Value);
        (discount.ValidFrom, discount.ValidTo) = (input.ValidFrom, input.ValidTo);
        (discount.MinOrder, discount.UsageLimit) = (input.MinOrder, input.UsageLimit);
        await unitOfWork.SaveChangesAsync(ct);
    }

    public async Task RemoveAsync(int id, CancellationToken ct = default)
    {
        var discount = await discounts.GetByIdAsync(id, ct) ?? throw new ArgumentException("Discount not found.");
        discounts.Remove(discount);
        await unitOfWork.SaveChangesAsync(ct);
    }

    public async Task<DiscountValidationResult> ValidateAsync(string code, decimal subtotal, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(code)) return Invalid("", subtotal, "Enter a promo code.");
        var normalized = Normalize(code);
        var discount = await discounts.GetByCodeAsync(normalized, ct);
        if (discount is null) return Invalid(normalized, subtotal, "Promo code not found.");

        var now = clock.UtcNow;
        if (discount.ValidFrom is { } from && now < from)
            return Invalid(normalized, subtotal, "This promo code is not active yet.");
        if (discount.ValidTo is { } to && now > to)
            return Invalid(normalized, subtotal, "This promo code has expired.");
        if (discount.UsageLimit is { } limit && discount.TimesUsed >= limit)
            return Invalid(normalized, subtotal, "This promo code has reached its usage limit.");
        if (subtotal < discount.MinOrder)
            return Invalid(normalized, subtotal, $"A minimum order of Rs. {discount.MinOrder:0.##} is needed for this code.");

        var amount = discount.Type == DiscountType.Percentage
            ? Math.Round(subtotal * discount.Value / 100m, 2, MidpointRounding.AwayFromZero)
            : Math.Min(discount.Value, subtotal);
        if (amount <= 0) return Invalid(normalized, subtotal, "This promo code has no value for this order.");
        return new DiscountValidationResult(true, discount.Code, amount, subtotal - amount, null);
    }

    public async Task RedeemAsync(string code, CancellationToken ct = default)
    {
        var discount = await discounts.GetByCodeAsync(Normalize(code), ct);
        if (discount is null || (discount.UsageLimit is { } limit && discount.TimesUsed >= limit)) return;
        discount.TimesUsed++;
        await unitOfWork.SaveChangesAsync(ct);
    }

    private static void Validate(DiscountInput input, string code)
    {
        if (code.Length is < 2 or > 40) throw new ArgumentException("Enter a promo code of 2 to 40 characters.");
        if (!Enum.IsDefined(input.Type)) throw new ArgumentException("Unknown discount type.");
        if (input.Type == DiscountType.Percentage && input.Value is <= 0 or > 100)
            throw new ArgumentException("A percentage discount must be between 0 and 100.");
        if (input.Type == DiscountType.FixedAmount && input.Value <= 0)
            throw new ArgumentException("A discount must be greater than zero.");
        if (input.ValidFrom is { } from && input.ValidTo is { } to && to < from)
            throw new ArgumentException("The end date must be after the start date.");
        if (input.MinOrder < 0) throw new ArgumentException("Minimum order cannot be negative.");
        if (input.UsageLimit is <= 0) throw new ArgumentException("Usage limit must be at least 1.");
    }

    private static string Normalize(string code) => code.Trim().ToUpperInvariant();

    private static DiscountValidationResult Invalid(string code, decimal subtotal, string message) =>
        new(false, code, 0, subtotal, message);

    private static DiscountDto Map(Discount d) =>
        new(d.Id, d.Code, d.Type, d.Value, AsUtc(d.ValidFrom), AsUtc(d.ValidTo), d.MinOrder, d.UsageLimit, d.TimesUsed);

    private static DateTime? AsUtc(DateTime? value) =>
        value is { } v ? DateTime.SpecifyKind(v, DateTimeKind.Utc) : null;
}
