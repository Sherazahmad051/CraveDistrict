namespace CraveDistrict.Domain.Exceptions;

/// <summary>Base exception for business-rule violations.</summary>
public class DomainException(string message) : Exception(message);
