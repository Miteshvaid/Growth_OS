const { Server } = require("socket.io");
const FocusRoom = require("../models/FocusRoom");
const Feedback = require("../models/Feedback");
const { resolveUserFromToken } = require("../middleware/authMiddleware");
const { env } = require("../config/env");

function parseCookies(cookieHeader = "") {
  const map = {};
  cookieHeader.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx > 0) {
      map[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  });
  return map;
}

function serializeRoom(room) {
  return {
    code: room.code,
    name: room.name,
    hostId: String(room.hostId),
    status: room.status,
    durationMinutes: room.durationMinutes,
    breakMinutes: room.breakMinutes,
    phaseStartedAt: room.phaseStartedAt,
    phaseEndsAt: room.phaseEndsAt,
    remainingMsWhenPaused: room.remainingMsWhenPaused,
    completedSessions: room.completedSessions,
    serverNow: Date.now(),
    participants: (room.participants || []).map((p) => ({
      userId: String(p.userId),
      name: p.name,
      ready: p.ready,
      isOnline: p.isOnline,
    })),
    expiresAt: room.expiresAt,
  };
}

function initFocusSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.CORS_ORIGINS,
      credentials: true,
    },
    transports: ["websocket", "polling"],
  });

  // WebSocket authentication via HttpOnly cookie or handshake auth token
  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie || "");
      const token =
        cookies[env.COOKIE_NAME] ||
        socket.handshake.auth?.token ||
        (socket.handshake.headers.authorization || "").replace(/^Bearer\s+/i, "");

      if (!token) return next(new Error("Authentication required"));
      const resolved = await resolveUserFromToken(token);
      if (!resolved?.user) return next(new Error("Invalid session"));
      socket.user = resolved.user;
      return next();
    } catch {
      return next(new Error("Authentication failed"));
    }
  });

  io.on("connection", (socket) => {
    let activeCode = null;

    const emitRoomState = async (code) => {
      const room = await FocusRoom.findOne({ code });
      if (room) io.to(`room:${code}`).emit("room:state", serializeRoom(room));
    };

    socket.on("room:join", async ({ code }, ack) => {
      try {
        const cleanCode = String(code || "").trim().toUpperCase();
        const room = await FocusRoom.findOne({ code: cleanCode, expiresAt: { $gt: new Date() } });
        if (!room) return ack?.({ ok: false, message: "Focus room not found or expired." });
        if (room.removedUserIds?.some((id) => String(id) === String(socket.user._id))) {
          return ack?.({ ok: false, message: "You were removed from this room." });
        }

        const existing = room.participants.find((p) => String(p.userId) === String(socket.user._id));
        if (existing) {
          existing.isOnline = true;
          existing.name = socket.user.name;
        } else {
          if (room.participants.length >= 20) {
            return ack?.({ ok: false, message: "Room is full (20 max)." });
          }
          room.participants.push({ userId: socket.user._id, name: socket.user.name, ready: false, isOnline: true });
        }
        await room.save();

        activeCode = cleanCode;
        socket.join(`room:${cleanCode}`);
        io.to(`room:${cleanCode}`).emit("room:state", serializeRoom(room));
        ack?.({ ok: true, room: serializeRoom(room) });
      } catch {
        ack?.({ ok: false, message: "Unable to join room." });
      }
    });

    socket.on("room:ready", async ({ code, ready }) => {
      const cleanCode = String(code || activeCode || "").toUpperCase();
      const room = await FocusRoom.findOne({ code: cleanCode });
      if (!room) return;
      const p = room.participants.find((x) => String(x.userId) === String(socket.user._id));
      if (!p) return;
      p.ready = Boolean(ready);
      await room.save();
      io.to(`room:${cleanCode}`).emit("room:state", serializeRoom(room));
    });

    socket.on("room:control", async ({ code, action, durationMinutes }) => {
      const cleanCode = String(code || activeCode || "").toUpperCase();
      const room = await FocusRoom.findOne({ code: cleanCode });
      if (!room) return;
      if (String(room.hostId) !== String(socket.user._id)) return; // Host only

      const now = Date.now();
      if (action === "start") {
        const mins = Math.max(5, Math.min(180, Number(durationMinutes) || room.durationMinutes));
        room.durationMinutes = mins;
        const ms = room.status === "paused" && room.remainingMsWhenPaused
          ? room.remainingMsWhenPaused
          : mins * 60 * 1000;
        room.status = "running";
        room.phaseStartedAt = new Date(now);
        room.phaseEndsAt = new Date(now + ms);
        room.remainingMsWhenPaused = null;
      } else if (action === "pause" && room.status === "running") {
        room.status = "paused";
        room.remainingMsWhenPaused = Math.max(0, new Date(room.phaseEndsAt).getTime() - now);
        room.phaseEndsAt = null;
      } else if (action === "break") {
        room.status = "break";
        room.completedSessions = (room.completedSessions || 0) + 1;
        room.phaseStartedAt = new Date(now);
        room.phaseEndsAt = new Date(now + (room.breakMinutes || 5) * 60 * 1000);
        room.remainingMsWhenPaused = null;
      } else if (action === "complete") {
        room.status = "ended";
        room.completedSessions = (room.completedSessions || 0) + 1;
        room.phaseEndsAt = null;
        room.remainingMsWhenPaused = null;
      } else if (action === "reset") {
        room.status = "lobby";
        room.phaseStartedAt = null;
        room.phaseEndsAt = null;
        room.remainingMsWhenPaused = null;
      }
      await room.save();
      io.to(`room:${cleanCode}`).emit("room:state", serializeRoom(room));
    });

    socket.on("room:remove", async ({ code, targetUserId }) => {
      const cleanCode = String(code || activeCode || "").toUpperCase();
      const room = await FocusRoom.findOne({ code: cleanCode });
      if (!room || String(room.hostId) !== String(socket.user._id)) return;
      if (String(targetUserId) === String(room.hostId)) return;

      room.participants = room.participants.filter((p) => String(p.userId) !== String(targetUserId));
      room.removedUserIds.push(targetUserId);
      await room.save();
      io.to(`room:${cleanCode}`).emit("room:removed", { userId: String(targetUserId) });
      io.to(`room:${cleanCode}`).emit("room:state", serializeRoom(room));
    });

    socket.on("room:report", async ({ code, targetUserId, reason }) => {
      if (!reason) return;
      await Feedback.create({
        userId: socket.user._id,
        type: "abuse",
        subject: `Focus Room Report (${String(code || "").toUpperCase()})`,
        message: `Reported user ${targetUserId}: ${String(reason).slice(0, 500)}`,
      }).catch(() => {});
    });

    socket.on("disconnect", async () => {
      if (!activeCode) return;
      const room = await FocusRoom.findOne({ code: activeCode });
      if (!room) return;
      const p = room.participants.find((x) => String(x.userId) === String(socket.user._id));
      if (p) {
        p.isOnline = false;
        await room.save().catch(() => {});
        await emitRoomState(activeCode);
      }
    });
  });

  return io;
}

module.exports = { initFocusSocket, serializeRoom };
