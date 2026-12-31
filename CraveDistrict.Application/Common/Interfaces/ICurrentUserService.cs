namespace CraveDistrict.Application.Common.Interfaces;

/// <summary>Identity of the signed-in staff user for the current request.</summary>
public interface ICurrentUserService
{
    string UserId { get; }
    bool IsInRole(string role);
}
