const { getDb } = require('../config/firebase');
const { generatePin } = require('../utils/pinGenerator');
const { SESSION_STATES } = require('../utils/constants');
const logger = require('../utils/logger');

/**
 * In-memory session store for real-time game state.
 * Sessions are also persisted to Firestore for history.
 * Key: session PIN, Value: session object
 */
const activeSessions = new Map();

/**
 * Create a new session for a quiz.
 */
async function createSession(quizId, teacherId, quizData) {
  const existingPins = new Set(activeSessions.keys());
  const pin = generatePin(existingPins);

  const session = {
    pin,
    quizId,
    teacherId,
    state: SESSION_STATES.LOBBY,
    quiz: quizData,
    currentQuestionIndex: -1,
    cubes: new Map(),       // cubeId → { teamName, joinedAt, connected, socketId }
    answers: new Map(),     // `${cubeId}:${questionIndex}` → answer data
    scores: new Map(),      // cubeId → totalScore
    questionTimer: null,
    questionStartTime: null,
    settings: {
      questionTimeLimit: quizData.settings?.defaultTimeLimit || 20,
      showLiveAnswerCount: true,
      showLeaderboardAfterEach: true,
    },
    createdAt: Date.now(),
    startedAt: null,
    completedAt: null,
  };

  activeSessions.set(pin, session);

  // Persist to Firestore
  const db = getDb();
  if (db) {
    try {
      await db.collection('sessions').doc(pin).set({
        pin,
        quizId,
        teacherId,
        state: SESSION_STATES.LOBBY,
        createdAt: new Date(),
        participants: [],
      });
    } catch (err) {
      logger.warn('Failed to persist session to Firestore:', err.message);
    }
  }

  logger.info(`📌 Session created: ${pin} for quiz "${quizData.title}"`);
  return session;
}

/**
 * Get an active session by PIN.
 */
function getSession(pin) {
  return activeSessions.get(pin) || null;
}

/**
 * Get all active session PINs.
 */
function getActivePins() {
  return new Set(activeSessions.keys());
}

/**
 * Add a cube to a session.
 */
function addCube(pin, cubeId, teamName, socketId) {
  const session = activeSessions.get(pin);
  if (!session) return null;

  session.cubes.set(cubeId, {
    teamName: teamName || `Cube ${cubeId}`,
    joinedAt: Date.now(),
    connected: true,
    socketId,
  });

  // Initialize score
  if (!session.scores.has(cubeId)) {
    session.scores.set(cubeId, 0);
  }

  logger.info(`🟦 Cube "${cubeId}" joined session ${pin} (total: ${session.cubes.size})`);
  return session;
}

/**
 * Remove a cube from a session (or mark disconnected).
 */
function removeCube(pin, cubeId) {
  const session = activeSessions.get(pin);
  if (!session) return null;

  const cube = session.cubes.get(cubeId);
  if (cube) {
    cube.connected = false;
    logger.info(`🟦 Cube "${cubeId}" disconnected from session ${pin}`);
  }
  return session;
}

/**
 * Reconnect a cube.
 */
function reconnectCube(pin, cubeId, socketId) {
  const session = activeSessions.get(pin);
  if (!session) return null;

  const cube = session.cubes.get(cubeId);
  if (cube) {
    cube.connected = true;
    cube.socketId = socketId;
    logger.info(`🟦 Cube "${cubeId}" reconnected to session ${pin}`);
  }
  return session;
}

/**
 * Update session state.
 */
function updateState(pin, newState) {
  const session = activeSessions.get(pin);
  if (!session) return null;

  const oldState = session.state;
  session.state = newState;
  logger.info(`🔄 Session ${pin}: ${oldState} → ${newState}`);

  // Persist state changes to Firestore
  const db = getDb();
  if (db) {
    db.collection('sessions').doc(pin).update({ state: newState }).catch(() => {});
  }

  return session;
}

/**
 * Get connected cubes list for a session (serializable).
 */
function getConnectedCubes(pin) {
  const session = activeSessions.get(pin);
  if (!session) return [];

  return Array.from(session.cubes.entries())
    .filter(([, cube]) => cube.connected)
    .map(([id, cube]) => ({
      cubeId: id,
      teamName: cube.teamName,
      joinedAt: cube.joinedAt,
    }));
}

/**
 * Get leaderboard (sorted by score descending).
 */
function getLeaderboard(pin) {
  const session = activeSessions.get(pin);
  if (!session) return [];

  return Array.from(session.scores.entries())
    .map(([cubeId, score]) => ({
      cubeId,
      teamName: session.cubes.get(cubeId)?.teamName || cubeId,
      score,
    }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Complete and archive a session.
 */
async function completeSession(pin) {
  const session = activeSessions.get(pin);
  if (!session) return null;

  session.state = SESSION_STATES.COMPLETED;
  session.completedAt = Date.now();

  // Clear any running timer
  if (session.questionTimer) {
    clearInterval(session.questionTimer);
    session.questionTimer = null;
  }

  const leaderboard = getLeaderboard(pin);

  // Persist final results to Firestore
  const db = getDb();
  if (db) {
    try {
      const answersArray = Array.from(session.answers.entries()).map(([key, data]) => ({
        key,
        ...data,
      }));

      await db.collection('results').doc(pin).set({
        sessionId: pin,
        quizId: session.quizId,
        teacherId: session.teacherId,
        rankings: leaderboard,
        answers: answersArray,
        completedAt: new Date(),
      });

      await db.collection('sessions').doc(pin).update({
        state: SESSION_STATES.COMPLETED,
        completedAt: new Date(),
        participants: Array.from(session.cubes.entries()).map(([id, c]) => ({
          cubeId: id,
          teamName: c.teamName,
          joinedAt: new Date(c.joinedAt),
        })),
      });
    } catch (err) {
      logger.warn('Failed to persist results to Firestore:', err.message);
    }
  }

  logger.info(`🏁 Session ${pin} completed. Winner: ${leaderboard[0]?.teamName}`);

  // Remove from active sessions after a delay
  setTimeout(() => {
    activeSessions.delete(pin);
    logger.info(`🗑️  Session ${pin} removed from memory`);
  }, 60 * 60 * 1000); // keep for 1 hour

  return { session, leaderboard };
}

/**
 * Delete / cancel a session.
 */
function cancelSession(pin) {
  const session = activeSessions.get(pin);
  if (!session) return null;

  if (session.questionTimer) {
    clearInterval(session.questionTimer);
  }

  session.state = SESSION_STATES.CANCELLED;
  activeSessions.delete(pin);

  const db = getDb();
  if (db) {
    db.collection('sessions').doc(pin).update({ state: SESSION_STATES.CANCELLED }).catch(() => {});
  }

  logger.info(`❌ Session ${pin} cancelled`);
  return session;
}

module.exports = {
  createSession,
  getSession,
  getActivePins,
  addCube,
  removeCube,
  reconnectCube,
  updateState,
  getConnectedCubes,
  getLeaderboard,
  completeSession,
  cancelSession,
};
