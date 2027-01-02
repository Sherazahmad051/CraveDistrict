namespace CraveDistrict.Application.Common;

/// <summary>Lifetimes for issued access JWTs and rotating refresh tokens.</summary>
public record AuthTokenSettings(TimeSpan AccessTokenLifetime, TimeSpan RefreshTokenLifetime);
