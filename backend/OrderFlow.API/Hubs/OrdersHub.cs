using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace OrderFlow.API.Hubs;

[Authorize(Roles = "Admin")]
public class OrdersHub : Hub
{
}
