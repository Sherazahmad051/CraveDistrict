namespace CraveDistrict.Domain.ValueObjects;

/// <summary>Amount in PKR with two decimal places. Useful for new pricing code; existing orders store decimals.</summary>
public readonly record struct Money(decimal Amount)
{
    public static Money Zero => new(0);
    public Money Add(Money other) => new(Amount + other.Amount);
    public Money Multiply(int quantity) => new(Amount * quantity);
}
