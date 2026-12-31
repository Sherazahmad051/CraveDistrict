using System.Security.Claims;
using CraveDistrict.Application.Common.Interfaces;
using Microsoft.AspNetCore.Http;

namespace CraveDistrict.Infrastructure.Services;

public class CurrentUserService(IHttpContextAccessor accessor) : ICurrentUserService
{
    // Tokens issued by IdentityService carry the user id in "sub".
    public string UserId => accessor.HttpContext?.User.FindFirstValue("sub")
        ?? accessor.HttpContext?.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "unknown";

    public bool IsInRole(string role) => accessor.HttpContext?.User.IsInRole(role) ?? false;
}
