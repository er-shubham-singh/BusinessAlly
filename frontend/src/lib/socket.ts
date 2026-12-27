"use client";

import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;
let boundToken: string | null = null;

export function getSocket(): Socket {
  const token = typeof window !== "undefined" ? localStorage.getItem("ba_token") : null;
  if (socket && boundToken === token) return socket;
  if (socket) {
    socket.disconnect();
    socket = null;
  }
  boundToken = token;
  const url = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:5000";
  socket = io(url, {
    withCredentials: true,
    autoConnect: true,
    auth: token ? { token } : undefined,
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1500,
  });
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
    boundToken = null;
  }
}
