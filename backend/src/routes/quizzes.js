const express = require('express');
const router = express.Router();
const quizService = require('../services/quizService');
const { authMiddleware } = require('../middleware/auth');

// All quiz routes require authentication
router.use(authMiddleware);

// GET /api/quizzes — List all quizzes for the authenticated teacher
router.get('/', async (req, res, next) => {
  try {
    const quizzes = await quizService.getQuizzesByTeacher(req.user.uid);
    res.json({ quizzes });
  } catch (err) {
    next(err);
  }
});

// POST /api/quizzes — Create a new quiz
router.post('/', async (req, res, next) => {
  try {
    const quiz = await quizService.createQuiz(req.user.uid, req.body);
    res.status(201).json({ quiz });
  } catch (err) {
    next(err);
  }
});

// GET /api/quizzes/:id — Get a single quiz
router.get('/:id', async (req, res, next) => {
  try {
    const quiz = await quizService.getQuiz(req.params.id);
    if (!quiz) return res.status(404).json({ error: 'Quiz not found' });
    if (quiz.teacherId !== req.user.uid) return res.status(403).json({ error: 'Forbidden' });
    res.json({ quiz });
  } catch (err) {
    next(err);
  }
});

// PUT /api/quizzes/:id — Update a quiz
router.put('/:id', async (req, res, next) => {
  try {
    const quiz = await quizService.updateQuiz(req.params.id, req.user.uid, req.body);
    if (!quiz) return res.status(404).json({ error: 'Quiz not found' });
    res.json({ quiz });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/quizzes/:id — Delete a quiz
router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await quizService.deleteQuiz(req.params.id, req.user.uid);
    if (!deleted) return res.status(404).json({ error: 'Quiz not found' });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
