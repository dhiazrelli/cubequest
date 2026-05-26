const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const env = require('./config/env');
const { initializeFirebase } = require('./config/firebase');
const { setupSocketHandlers } = require('./sockets/socketHandler');
const { errorHandler } = require('./middleware/errorHandler');
const quizzesRouter = require('./routes/quizzes');
const sessionsRouter = require('./routes/sessions');
const { seedDemoQuizzes, simulateCubeJoins, simulateCubeAnswers } = require('./services/demoService');
const sessionService = require('./services/sessionService');
const logger = require('./utils/logger');

// Initialize Firebase (gracefully fails if not configured)
initializeFirebase();

// Express app
const app = express();
const server = http.createServer(app);

// Socket.IO
const io = new Server(server, {
  cors: {
    origin: env.corsOrigins,
    methods: ['GET', 'POST'],
  },
  pingInterval: 10000,
  pingTimeout: 5000,
});

// Middleware
app.use(cors({ origin: env.corsOrigins }));
app.use(express.json({ limit: '10mb' }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: Date.now(),
    version: '1.0.0',
    mode: 'demo',
  });
});

// ─── DEMO ENDPOINTS ────────────────────────────────────────
// These allow the dashboard to simulate cubes without real hardware

// Simulate cubes joining a session
app.post('/api/demo/simulate-cubes', (req, res) => {
  const { pin, count } = req.body;
  const session = sessionService.getSession(pin);
  if (!session) return res.status(404).json({ error: 'Session not found' });

  simulateCubeJoins(pin, io, count || 5);
  res.json({ success: true, message: `Simulating ${count || 5} cubes joining session ${pin}` });
});

// Simulate cubes answering the current question
app.post('/api/demo/simulate-answers', (req, res) => {
  const { pin } = req.body;
  const session = sessionService.getSession(pin);
  if (!session) return res.status(404).json({ error: 'Session not found' });

  simulateCubeAnswers(pin, io);
  res.json({ success: true, message: `Simulating cube answers for session ${pin}` });
});

// REST Routes
app.use('/api/quizzes', quizzesRouter);
app.use('/api/sessions', sessionsRouter);

// Error handler
app.use(errorHandler);

// WebSocket handlers
setupSocketHandlers(io);

// Start server
server.listen(env.port, async () => {
  logger.info(`
  ╔══════════════════════════════════════════╗
  ║     🎮  CubeQuest Backend  v1.0.0       ║
  ║           ✨ DEMO MODE ✨               ║
  ║                                          ║
  ║  REST API:   http://localhost:${env.port}      ║
  ║  WebSocket:  ws://localhost:${env.port}        ║
  ║  Dashboard:  http://localhost:5173       ║
  ║  Wallboard:  http://localhost:5174       ║
  ╚══════════════════════════════════════════╝
  `);

  // Seed demo quizzes
  await seedDemoQuizzes();
});

module.exports = { app, server, io };
