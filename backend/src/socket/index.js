import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

let ioInstance = null;

export function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: [env.clientUrl, env.publicSiteUrl, "https://www.pairwork.cv", "https://pairwork.cv", "http://localhost:3000", "http://127.0.0.1:3000"],
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        parseCookieToken(socket.handshake.headers?.cookie || "");
      if (token) {
        const decoded = jwt.verify(token, env.jwtSecret);
        socket.userId = String(decoded.sub);
        socket.userRole = decoded.role;
      }
      next();
    } catch {
      next();
    }
  });

  ioInstance.on("connection", (socket) => {
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
      if (socket.userRole === "admin") {
        socket.join("role:admin");
      }
      socket.emit("socket:ready", { userId: socket.userId, role: socket.userRole });
    }

    socket.on("join_conversation", (conversationId) => {
      if (conversationId) socket.join(`conv:${conversationId}`);
    });

    socket.on("leave_conversation", (conversationId) => {
      if (conversationId) socket.leave(`conv:${conversationId}`);
    });

    socket.on("join_booking", (bookingId) => {
      if (bookingId) socket.join(`booking:${bookingId}`);
    });

    socket.on("leave_booking", (bookingId) => {
      if (bookingId) socket.leave(`booking:${bookingId}`);
    });

    socket.on("typing", ({ conversationId, userName }) => {
      if (conversationId) {
        socket.to(`conv:${conversationId}`).emit("typing", { conversationId, userName });
      }
    });
  });

  return ioInstance;
}

function parseCookieToken(cookieHeader = "") {
  const parts = cookieHeader.split(";").map((p) => p.trim());
  for (const part of parts) {
    if (part.startsWith("ba_token=")) {
      return decodeURIComponent(part.slice("ba_token=".length));
    }
  }
  return null;
}

export function getIO() {
  return ioInstance;
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
}

export function emitToConversation(conversationId, event, payload) {
  if (!ioInstance || !conversationId) return;
  ioInstance.to(`conv:${String(conversationId)}`).emit(event, payload);
}

export function emitToBooking(bookingId, event, payload) {
  if (!ioInstance || !bookingId) return;
  ioInstance.to(`booking:${String(bookingId)}`).emit(event, payload);
}

export function emitToAdmins(event, payload) {
  if (!ioInstance) return;
  ioInstance.to("role:admin").emit(event, payload);
}
