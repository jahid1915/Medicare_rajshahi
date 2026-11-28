const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("./videoConsultationService");
const VideoConsultation = require("../models/VideoConsultation");

/**
 * Production-grade WebRTC signaling over Socket.io
 * Securely authenticated via short-lived consultation room tokens
 */
function initVideoSignaling(httpServer) {
  const io = new Server(httpServer, {
    path: "/socket.io",
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    },
    transports: ["websocket", "polling"],
    pingTimeout: 30000,
    pingInterval: 15000
  });

  const signaling = io.of("/video-signaling");

  // Authentication Middleware
  signaling.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) {
      return next(new Error("Authentication error: Room access token required"));
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      socket.data.user = decoded; // { consultationId, roomId, userId, role, name }
      next();
    } catch (err) {
      return next(new Error("Authentication error: Invalid or expired room token"));
    }
  });

  signaling.on("connection", (socket) => {
    const { consultationId, roomId, role, name, userId } = socket.data.user;
    console.log(`[WebRTC Signaling] User connected: ${name} (${role}) to room: ${roomId}`);

    socket.join(roomId);

    // Notify other participant in room
    socket.to(roomId).emit("peer-joined", {
      peerId: socket.id,
      role,
      name,
      userId
    });

    // WebRTC Offer
    socket.on("offer", (data) => {
      socket.to(roomId).emit("offer", {
        offer: data.offer,
        from: socket.id,
        role,
        name
      });
    });

    // WebRTC Answer
    socket.on("answer", (data) => {
      socket.to(roomId).emit("answer", {
        answer: data.answer,
        from: socket.id,
        role,
        name
      });
    });

    // WebRTC ICE Candidate
    socket.on("ice-candidate", (data) => {
      socket.to(roomId).emit("ice-candidate", {
        candidate: data.candidate,
        from: socket.id
      });
    });

    // Media State Toggles (Mic / Video)
    socket.on("media-toggle", (data) => {
      socket.to(roomId).emit("peer-media-toggle", {
        type: data.type, // 'audio' | 'video'
        enabled: data.enabled,
        role
      });
    });

    // In-Call Chat Message
    socket.on("chat-message", async (data) => {
      const messageObj = {
        senderRole: role,
        senderName: name,
        text: String(data.text || "").trim(),
        timestamp: new Date()
      };

      if (messageObj.text) {
        socket.to(roomId).emit("chat-message", messageObj);

        // Save into DB
        try {
          await VideoConsultation.updateOne(
            { roomId },
            { $push: { chatMessages: messageObj } }
          );
        } catch (e) {
          console.warn("Failed to persist in-call chat message:", e.message);
        }
      }
    });

    // Call End event
    socket.on("end-call", (data) => {
      socket.to(roomId).emit("call-ended", {
        endedBy: role,
        reason: data?.reason || "Consultation ended by participant"
      });
    });

    // Disconnect event
    socket.on("disconnect", () => {
      console.log(`[WebRTC Signaling] User disconnected: ${name} (${role}) from room: ${roomId}`);
      socket.to(roomId).emit("peer-left", {
        peerId: socket.id,
        role,
        name
      });
    });
  });

  return io;
}

module.exports = { initVideoSignaling };
