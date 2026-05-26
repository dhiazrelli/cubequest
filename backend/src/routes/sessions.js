const express = require('express');
const router = express.Router();
const sessionService = require('../services/sessionService');
const quizService = require('../services/quizService');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

// POST /api/sessions — Create a new session
router.post('/', async (req, res, next) => {
  try {
    const { quizId } = req.body;

    if (!quizId) {
      return res.status(400).json({ error: 'quizId is required' });
    }

    const quiz = await quizService.getQuiz(quizId);
    if (!quiz) {
      return res.status(404).json({ error: 'Quiz not found' });
    }

    if (quiz.teacherId !== req.user.uid) {
      return res.status(403).json({ error: 'You do not own this quiz' });
    }

    if (!quiz.questions || quiz.questions.length === 0) {
      return res.status(400).json({ error: 'Quiz has no questions' });
    }

    const session = await sessionService.createSession(quizId, req.user.uid, quiz);

    res.status(201).json({
      session: {
        pin: session.pin,
        quizTitle: quiz.title,
        totalQuestions: quiz.totalQuestions,
        state: session.state,
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/sessions/:pin — Get session status
router.get('/:pin', async (req, res, next) => {
  try {
    const session = sessionService.getSession(req.params.pin);
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    res.json({
      session: {
        pin: session.pin,
        state: session.state,
        quizTitle: session.quiz.title,
        totalQuestions: session.quiz.totalQuestions,
        currentQuestionIndex: session.currentQuestionIndex,
        cubes: sessionService.getConnectedCubes(session.pin),
        leaderboard: sessionService.getLeaderboard(session.pin),
      },
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/sessions/:pin — Cancel a session
router.delete('/:pin', async (req, res, next) => {
  try {
    const session = sessionService.cancelSession(req.params.pin);
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
