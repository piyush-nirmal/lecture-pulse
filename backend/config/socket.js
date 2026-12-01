import { Server } from 'socket.io';
import { saveChatMessage } from './db.js';

let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: [
        'http://localhost:5173',
        'http://localhost:3000',
        'http://127.0.0.1:5173',
        'http://127.0.0.1:3000',
        '*'
      ],
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      credentials: true,
    },
  });

  io.on('connection', (socket) => {
    console.log(`[Socket.IO] Client connected: ${socket.id}`);

    // ── Real-time Chat ────────────────────────────────────────────────────────
    // Client emits: { sessionId, sender, role, text, timestamp }
    // Server broadcasts to all: 'chat:message' with the same payload + socketId
    socket.on('chat:send', (data) => {
      const message = {
        sessionId:  data.sessionId  || 'general',
        sender:     data.sender     || (data.role === 'professor' ? 'Professor' : 'Student'),
        role:       data.role       || 'student',
        text:       data.text       || '',
        timestamp:  data.timestamp  || new Date().toISOString(),
        socketId:   socket.id,
      };

      if (!message.text.trim()) return;

      console.log(`[Chat] ${message.sender}: ${message.text.slice(0, 60)}`);

      // Persist to Firestore / memory store (non-blocking)
      saveChatMessage(message).catch((err) => {
        console.error('[Chat] Failed to persist message:', err.message);
      });

      // Broadcast to ALL clients (including sender so their UI updates)
      io.emit('chat:message', message);
    });

    // ── Telemetry ─────────────────────────────────────────────────────────────
    socket.on('telemetry:status', (data) => {
      io.emit('telemetry:update', data);
    });

    socket.on('disconnect', () => {
      console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
    });
  });

  return io;
}

export function getIO() {
  return io;
}

export function broadcast(event, data) {
  if (io) {
    io.emit(event, data);
  }
}
