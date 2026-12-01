import express from 'express';
import http from 'http';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from backend/.env
dotenv.config({ path: path.join(__dirname, '.env') });

import { initDb } from './config/db.js';
import { initSocket } from './config/socket.js';
import { router as apiRouter } from './routes/api.js';
import { authMiddleware } from './middleware/authMiddleware.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();
const server = http.createServer(app);

const PORT = parseInt(process.env.PORT || '5000', 10);

// Configure CORS for local development and production
app.use(
  cors({
    origin: [
      'http://localhost:5173',
      'http://localhost:3000',
      'http://127.0.0.1:5173',
      'http://127.0.0.1:3000',
      '*',
    ],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Attach Auth context
app.use(authMiddleware);

// Mount API routes
app.use('/api', apiRouter);

// Serve frontend static files if built
const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(frontendDist));

// Single Page Application Fallback
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  const indexPath = path.join(frontendDist, 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) {
      res.status(200).send(`
        <!DOCTYPE html>
        <html>
          <head><title>LecturePulse Backend API</title></head>
          <body style="font-family: sans-serif; padding: 2rem; background: #0f172a; color: #f8fafc;">
            <h2>🚀 LecturePulse API & Socket.IO Server</h2>
            <p>Backend is active on <strong>port ${PORT}</strong>.</p>
            <p>API Endpoint: <a href="/api/health" style="color: #38bdf8;">/api/health</a></p>
            <p>Active Session: <a href="/api/session/active" style="color: #38bdf8;">/api/session/active</a></p>
            <p>Frontend dev server running at: <a href="http://localhost:5173" style="color: #38bdf8;">http://localhost:5173</a></p>
          </body>
        </html>
      `);
    }
  });
});

// Centralized error handling
app.use(errorHandler);

// Initialize Socket.IO
initSocket(server);

// Start server and initialize PostgreSQL database
server.listen(PORT, async () => {
  console.log(`===============================================`);
  console.log(`🚀 LecturePulse Backend Server running on port ${PORT}`);
  console.log(`🔗 API Base: http://localhost:${PORT}/api`);
  console.log(`⚡ Real-time: Socket.IO initialized`);
  console.log(`===============================================`);
  await initDb();
});
