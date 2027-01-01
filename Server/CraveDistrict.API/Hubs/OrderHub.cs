using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace CraveDistrict.API.Hubs;

[Authorize(Roles = "Administrator,Manager,Cashier,Kitchen")]
public class OrderHub : Hub;
