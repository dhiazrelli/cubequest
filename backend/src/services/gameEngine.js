const sessionService = require('./sessionService');
const scoringService = require('./scoringService');
const { SESSION_STATES, ANSWERS } = require('../utils/constants');
const logger = require('../utils/logger');

/**
 * The Game Engine orchestrates the quiz gameplay:
 * - Question sequencing
 * - Timer management
 * - Answer processing
 * - Score calculation
 * - State transitions
 */

/**
 * Start a session (transition from LOBBY → ACTIVE, then launch first question).
 */
function startSession(pin, io) {
  const session = sessionService.getSession(pin);
  if (!session) throw new Error(`Session ${pin} not found`);
  if (session.state !== SESSION_STATES.LOBBY) {
    throw new Error(`Cannot start session in state: ${session.state}`);
  }

  if (session.cubes.size === 0) {
    throw new Error('No cubes connected. Cannot start.');
  }

  sessionService.updateState(pin, SESSION_STATES.ACTIVE);
  session.startedAt = Date.now();

  // Notify everyone
  io.to(`session:${pin}`).emit('session:started', {
    totalQuestions: session.quiz.totalQuestions,
    totalCubes: session.cubes.size,
  });

  logger.info(`🚀 Session ${pin} started with ${session.cubes.size} cubes`);

  // Auto-launch first question after a short delay (get ready screen)
  setTimeout(() => {
    launchNextQuestion(pin, io);
  }, 3000);
}

/**
 * Launch the next question in the session.
 */
function launchNextQuestion(pin, io) {
  const session = sessionService.getSession(pin);
  if (!session) return;

  session.currentQuestionIndex++;
  const qIdx = session.currentQuestionIndex;

  if (qIdx >= session.quiz.questions.length) {
    // No more questions — end session
    endSession(pin, io);
    return;
  }

  const question = session.quiz.questions[qIdx];
  sessionService.updateState(pin, SESSION_STATES.QUESTION_ACTIVE);
  session.questionStartTime = Date.now();

  // Send question to wall board (with full data)
  io.to(`wallboard:${pin}`).emit('question:display', {
    questionIndex: qIdx,
    totalQuestions: session.quiz.totalQuestions,
    text: question.text,
    image: question.image,
    options: question.options,
    timeLimit: question.timeLimit,
  });

  // Send question start to cubes (minimal data — cubes have no screen)
  io.to(`cubes:${pin}`).emit('question:start', {
    questionIndex: qIdx,
    timeLimit: question.timeLimit,
  });

  // Send to dashboard
  io.to(`dashboard:${pin}`).emit('question:started', {
    questionIndex: qIdx,
    totalQuestions: session.quiz.totalQuestions,
    text: question.text,
    timeLimit: question.timeLimit,
  });

  logger.info(`❓ Session ${pin}: Question ${qIdx + 1}/${session.quiz.totalQuestions}`);

  // Start countdown timer
  let remaining = question.timeLimit;

  session.questionTimer = setInterval(() => {
    remaining--;

    io.to(`wallboard:${pin}`).emit('timer:tick', { remaining });

    if (remaining <= 0) {
      clearInterval(session.questionTimer);
      session.questionTimer = null;
      endQuestion(pin, io);
    }
  }, 1000);
}

/**
 * Process an incoming answer from a cube.
 */
function processAnswer(pin, cubeId, answer, io) {
  const session = sessionService.getSession(pin);
  if (!session) return { error: 'Session not found' };
  if (session.state !== SESSION_STATES.QUESTION_ACTIVE) {
    return { error: 'No active question' };
  }

  if (!ANSWERS.includes(answer)) {
    return { error: 'Invalid answer' };
  }

  const qIdx = session.currentQuestionIndex;
  const answerKey = `${cubeId}:${qIdx}`;

  // Check for duplicate answer
  if (session.answers.has(answerKey)) {
    return { error: 'Already answered' };
  }

  const question = session.quiz.questions[qIdx];
  const responseTimeMs = Date.now() - session.questionStartTime;
  const isCorrect = answer === question.correctAnswer;
  const timeLimitMs = question.timeLimit * 1000;
  const score = scoringService.calculateScore(isCorrect, responseTimeMs, timeLimitMs, question.points);

  // Store answer
  const answerData = {
    cubeId,
    questionIndex: qIdx,
    answer,
    isCorrect,
    responseTimeMs,
    score,
    timestamp: Date.now(),
  };
  session.answers.set(answerKey, answerData);

  // Update total score
  const currentScore = session.scores.get(cubeId) || 0;
  session.scores.set(cubeId, currentScore + score);

  // Count answers for this question
  const answerCounts = { A: 0, B: 0, C: 0, D: 0 };
  let totalAnswered = 0;
  for (const [key, data] of session.answers) {
    if (key.endsWith(`:${qIdx}`)) {
      answerCounts[data.answer]++;
      totalAnswered++;
    }
  }

  const teamName = session.cubes.get(cubeId)?.teamName || cubeId;
  logger.info(`✅ Session ${pin}: ${teamName} answered ${answer} (${isCorrect ? 'CORRECT' : 'WRONG'}) in ${responseTimeMs}ms → +${score} pts`);

  // Broadcast live answer count to wall board
  io.to(`wallboard:${pin}`).emit('answers:live', {
    totalAnswered,
    totalCubes: session.cubes.size,
    counts: answerCounts,
  });

  // Broadcast progress to dashboard
  io.to(`dashboard:${pin}`).emit('session:progress', {
    questionIndex: qIdx,
    answered: totalAnswered,
    total: session.cubes.size,
  });

  // If all cubes have answered, end question early
  const connectedCubes = Array.from(session.cubes.values()).filter(c => c.connected).length;
  if (totalAnswered >= connectedCubes) {
    logger.info(`⏩ Session ${pin}: All cubes answered — ending question early`);
    if (session.questionTimer) {
      clearInterval(session.questionTimer);
      session.questionTimer = null;
    }
    // Small delay so the last answer animation shows
    setTimeout(() => endQuestion(pin, io), 500);
  }

  return { success: true, score, isCorrect };
}

/**
 * End the current question — reveal answer and show leaderboard.
 */
function endQuestion(pin, io) {
  const session = sessionService.getSession(pin);
  if (!session) return;

  sessionService.updateState(pin, SESSION_STATES.QUESTION_REVIEW);
  const qIdx = session.currentQuestionIndex;
  const question = session.quiz.questions[qIdx];

  // Compile answer breakdown
  const breakdown = { A: 0, B: 0, C: 0, D: 0, total: 0 };
  for (const [key, data] of session.answers) {
    if (key.endsWith(`:${qIdx}`)) {
      breakdown[data.answer]++;
      breakdown.total++;
    }
  }

  // Send answer reveal to wall board
  io.to(`wallboard:${pin}`).emit('question:reveal', {
    questionIndex: qIdx,
    correctAnswer: question.correctAnswer,
    breakdown,
  });

  // Send to cubes (so LEDs show correct/wrong)
  io.to(`cubes:${pin}`).emit('question:end', {
    questionIndex: qIdx,
    correctAnswer: question.correctAnswer,
  });

  // Send leaderboard
  const leaderboard = sessionService.getLeaderboard(pin);
  io.to(`wallboard:${pin}`).emit('leaderboard:update', {
    rankings: leaderboard.slice(0, 10), // top 10
  });

  io.to(`dashboard:${pin}`).emit('question:ended', {
    questionIndex: qIdx,
    correctAnswer: question.correctAnswer,
    breakdown,
    leaderboard: leaderboard.slice(0, 10),
  });

  logger.info(`📊 Session ${pin}: Q${qIdx + 1} results — correct: ${breakdown[question.correctAnswer]}/${breakdown.total}`);
}

/**
 * Manually advance to next question (called by teacher).
 */
function nextQuestion(pin, io) {
  const session = sessionService.getSession(pin);
  if (!session) return;

  if (session.state !== SESSION_STATES.QUESTION_REVIEW) {
    throw new Error(`Cannot advance in state: ${session.state}`);
  }

  // Show "get ready" then launch question
  io.to(`wallboard:${pin}`).emit('question:getready', {
    questionIndex: session.currentQuestionIndex + 1,
    totalQuestions: session.quiz.totalQuestions,
  });

  setTimeout(() => {
    launchNextQuestion(pin, io);
  }, 3000);
}

/**
 * End the session — show final podium.
 */
async function endSession(pin, io) {
  const result = await sessionService.completeSession(pin);
  if (!result) return;

  const { leaderboard } = result;
  const top3 = leaderboard.slice(0, 3).map((entry, idx) => ({
    rank: idx + 1,
    ...entry,
  }));

  io.to(`session:${pin}`).emit('session:podium', { top3, fullRankings: leaderboard });
  io.to(`cubes:${pin}`).emit('session:end', { rankings: leaderboard });

  logger.info(`🏆 Session ${pin} finished! Podium: ${top3.map(t => t.teamName).join(', ')}`);
}

/**
 * Pause/resume session.
 */
function pauseSession(pin, io) {
  const session = sessionService.getSession(pin);
  if (!session) return;

  if (session.questionTimer) {
    clearInterval(session.questionTimer);
    session.questionTimer = null;
  }

  sessionService.updateState(pin, SESSION_STATES.PAUSED);
  io.to(`session:${pin}`).emit('session:paused');
}

module.exports = {
  startSession,
  launchNextQuestion,
  processAnswer,
  endQuestion,
  nextQuestion,
  endSession,
  pauseSession,
};
