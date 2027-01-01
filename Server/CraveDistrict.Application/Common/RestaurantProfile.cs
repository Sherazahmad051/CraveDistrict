namespace CraveDistrict.Application.Common;

/// <summary>Restaurant identity defaults from configuration, used until settings are saved in the database.</summary>
public record RestaurantProfile(string Name, string Address, string Phone);
