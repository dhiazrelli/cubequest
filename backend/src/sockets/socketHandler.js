const sessionService = require('../services/sessionService');
const quizService = require('../services/quizService');
const gameEngine = require('../services/gameEngine');
const { CLIENT_TYPES } = require('../utils/constants');
const logger = require('../utils/logger');

/**
 * Set up all Socket.IO event handlers.
 * @param {import('socket.io').Server} io
 */
function setupSocketHandlers(io) {
  io.on('connection', (socket) => {
    logger.info(`🔌 Client connected: ${socket.id}`);

    // ─── GATEWAY EVENTS (ESP-NOW Bridge) ───────────────────────
    // The gateway ESP32 forwards ESP-NOW messages from cubes via WebSocket

    socket.on('gateway:register', (data) => {
      socket.clientType = CLIENT_TYPES.GATEWAY;
      socket.gatewayId = data.gatewayId;
      logger.info(`🌉 Gateway registered: ${data.gatewayId}`);
      socket.emit('gateway:registered', { success: true });
    });

    /**
     * Gateway forwards a cube join request.
     * The gateway translates ESP-NOW frames into Socket.IO events.
     */
    socket.on('gateway:cubeJoin', (data) => {
      const { cubeId, sessionId, teamName } = data;
      const session = sessionService.getSession(sessionId);

      if (!session) {
        socket.emit('gateway:response', {
          cubeId,
          event: 'join:failed',
          payload: { error: 'Session not found' },
        });
        return;
      }

      sessionService.addCube(sessionId, cubeId, teamName, socket.id);
      socket.join(`session:${sessionId}`);
      socket.join(`cubes:${sessionId}`);

      // Respond to gateway (to forward to cube via ESP-NOW)
      socket.emit('gateway:response', {
        cubeId,
        event: 'session:joined',
        payload: {
          success: true,
          sessionId,
          teamName: teamName || `Cube ${cubeId}`,
        },
      });

      // Notify dashboard and wallboard
      const cubes = sessionService.getConnectedCubes(sessionId);
      io.to(`dashboard:${sessionId}`).emit('session:cubeJoined', {
        cubeId,
        teamName: teamName || `Cube ${cubeId}`,
        totalCubes: cubes.length,
        cubes,
      });

      io.to(`wallboard:${sessionId}`).emit('lobby:update', {
        cubes,
        totalCubes: cubes.length,
      });
    });

    /**
     * Gateway forwards a cube answer.
     */
    socket.on('gateway:cubeAnswer', (data) => {
      const { cubeId, sessionId, answer } = data;
      const result = gameEngine.processAnswer(sessionId, cubeId, answer, io);

      // Send ack back through gateway
      socket.emit('gateway:response', {
        cubeId,
        event: 'answer:ack',
        payload: result,
      });
    });

    /**
     * Gateway forwards cube heartbeat.
     */
    socket.on('gateway:cubeHeartbeat', (data) => {
      const { cubeId, sessionId } = data;
      sessionService.reconnectCube(sessionId, cubeId, socket.id);
    });

    // ─── DIRECT CUBE EVENTS (WebSocket cubes, if any) ──────────

    socket.on('cube:join', (data) => {
      const { cubeId, sessionId, teamName } = data;
      const session = sessionService.getSession(sessionId);

      if (!session) {
        socket.emit('session:joined', { success: false, error: 'Session not found' });
        return;
      }

      socket.clientType = CLIENT_TYPES.CUBE;
      socket.cubeId = cubeId;
      socket.sessionId = sessionId;

      sessionService.addCube(sessionId, cubeId, teamName, socket.id);
      socket.join(`session:${sessionId}`);
      socket.join(`cubes:${sessionId}`);

      socket.emit('session:joined', {
        success: true,
        sessionId,
        teamName: teamName || `Cube ${cubeId}`,
      });

      const cubes = sessionService.getConnectedCubes(sessionId);
      io.to(`dashboard:${sessionId}`).emit('session:cubeJoined', {
        cubeId,
        teamName: teamName || `Cube ${cubeId}`,
        totalCubes: cubes.length,
        cubes,
      });

      io.to(`wallboard:${sessionId}`).emit('lobby:update', {
        cubes,
        totalCubes: cubes.length,
      });
    });

    socket.on('cube:answer', (data) => {
      const { cubeId, sessionId, answer } = data;
      const result = gameEngine.processAnswer(sessionId, cubeId, answer, io);
      socket.emit('answer:ack', result);
    });

    // ─── WALLBOARD EVENTS ──────────────────────────────────────

    socket.on('wallboard:join', (data) => {
      const { pin } = data;
      const session = sessionService.getSession(pin);

      if (!session) {
        socket.emit('wallboard:error', { error: 'Session not found' });
        return;
      }

      socket.clientType = CLIENT_TYPES.WALLBOARD;
      socket.sessionId = pin;
      socket.join(`session:${pin}`);
      socket.join(`wallboard:${pin}`);

      socket.emit('wallboard:joined', {
        success: true,
        session: {
          pin,
          state: session.state,
          quizTitle: session.quiz.title,
          totalQuestions: session.quiz.totalQuestions,
          cubes: sessionService.getConnectedCubes(pin),
        },
      });

      logger.info(`🟩 Wall board connected to session ${pin}`);
    });

    // ─── DASHBOARD EVENTS ──────────────────────────────────────

    socket.on('dashboard:join', (data) => {
      const { pin } = data;
      const session = sessionService.getSession(pin);

      if (!session) {
        socket.emit('dashboard:error', { error: 'Session not found' });
        return;
      }

      socket.clientType = CLIENT_TYPES.DASHBOARD;
      socket.sessionId = pin;
      socket.join(`session:${pin}`);
      socket.join(`dashboard:${pin}`);

      socket.emit('dashboard:joined', {
        success: true,
        session: {
          pin,
          state: session.state,
          quizTitle: session.quiz.title,
          totalQuestions: session.quiz.totalQuestions,
          cubes: sessionService.getConnectedCubes(pin),
        },
      });

      logger.info(`💻 Dashboard connected to session ${pin}`);
    });

    socket.on('session:start', (data) => {
      const { sessionId } = data;
      try {
        gameEngine.startSession(sessionId, io);
      } catch (err) {
        socket.emit('session:error', { error: err.message });
      }
    });

    socket.on('question:next', (data) => {
      const { sessionId } = data;
      try {
        gameEngine.nextQuestion(sessionId, io);
      } catch (err) {
        socket.emit('session:error', { error: err.message });
      }
    });

    socket.on('session:pause', (data) => {
      const { sessionId } = data;
      gameEngine.pauseSession(sessionId, io);
    });

    socket.on('session:end', async (data) => {
      const { sessionId } = data;
      await gameEngine.endSession(sessionId, io);
    });

    // ─── DISCONNECT ────────────────────────────────────────────

    socket.on('disconnect', (reason) => {
      logger.info(`🔌 Client disconnected: ${socket.id} (${reason})`);

      if (socket.sessionId && socket.cubeId) {
        sessionService.removeCube(socket.sessionId, socket.cubeId);

        const cubes = sessionService.getConnectedCubes(socket.sessionId);
        io.to(`dashboard:${socket.sessionId}`).emit('session:cubeLeft', {
          cubeId: socket.cubeId,
          totalCubes: cubes.length,
          cubes,
        });

        io.to(`wallboard:${socket.sessionId}`).emit('lobby:update', {
          cubes,
          totalCubes: cubes.length,
        });
      }
    });
  });
}

module.exports = { setupSocketHandlers };
