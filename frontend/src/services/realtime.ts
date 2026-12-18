import * as signalR from "@microsoft/signalr";
import { API_BASE_URL, getAdminToken } from "@/services/api";
import { Order } from "@/types/orderflow";

export type RealtimeConnectionState = "connected" | "reconnecting" | "disconnected";

export function createOrdersHubConnection(handlers: {
  onOrderCreated: (order: Order) => void;
  onOrderUpdated: (order: Order) => void;
  onStateChange?: (state: RealtimeConnectionState) => void;
  onReconnected?: () => void;
}): signalR.HubConnection {
  const connection = new signalR.HubConnectionBuilder()
    .withUrl(`${API_BASE_URL}/hubs/orders`, {
      accessTokenFactory: () => getAdminToken() ?? "",
    })
    .withAutomaticReconnect([0, 2000, 5000, 10000])
    .configureLogging(signalR.LogLevel.Warning)
    .build();

  connection.on("OrderCreated", handlers.onOrderCreated);
  connection.on("OrderUpdated", handlers.onOrderUpdated);

  connection.onreconnecting(() => handlers.onStateChange?.("reconnecting"));
  connection.onreconnected(() => {
    handlers.onStateChange?.("connected");
    handlers.onReconnected?.();
  });
  connection.onclose(() => handlers.onStateChange?.("disconnected"));

  return connection;
}
