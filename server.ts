import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  const PORT = 3000;

  // WebRTC Signaling logic
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("join-room", (roomId: string) => {
      socket.join(roomId);
      console.log(`User ${socket.id} joined room: ${roomId}`);
      socket.to(roomId).emit("user-joined", socket.id);
    });

    socket.on("offer", ({ roomId, offer, to }) => {
      if (to) {
        socket.to(to).emit("offer", { from: socket.id, offer });
      } else {
        socket.to(roomId).emit("offer", { from: socket.id, offer });
      }
    });

    socket.on("answer", ({ roomId, answer }) => {
      socket.to(roomId).emit("answer", { from: socket.id, answer });
    });

    socket.on("ice-candidate", ({ roomId, candidate, to }) => {
      if (to) {
        socket.to(to).emit("ice-candidate", { from: socket.id, candidate });
      } else {
        socket.to(roomId).emit("ice-candidate", { from: socket.id, candidate });
      }
    });

    socket.on("stream-ready", ({ roomId }) => {
      socket.to(roomId).emit("stream-ready", socket.id);
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
