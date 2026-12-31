import { io } from "socket.io-client";

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL;
const socketUrl = configuredApiBaseUrl?.replace(/\/api\/?$/, "") || "http://localhost:5000";

export const socket = io(socketUrl, {
  autoConnect: false,
  transports: ["websocket", "polling"],
});

export const connectSocket = () => {
  const token = localStorage.getItem("accessToken");
  if (!token) return;

  socket.auth = { token };
  if (!socket.connected) socket.connect();
};

export const disconnectSocket = () => {
  socket.disconnect();
};
