const { getDb } = require('../config/firebase');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

/**
 * In-memory quiz store (fallback when Firestore is unavailable).
 */
const localQuizzes = new Map();

/**
 * Create a new quiz.
 */
async function createQuiz(teacherId, quizData) {
  const quiz = {
    id: uuidv4(),
    teacherId,
    title: quizData.title || 'Untitled Quiz',
    description: quizData.description || '',
    questions: (quizData.questions || []).map((q, idx) => ({
      index: idx,
      text: q.text || '',
      image: q.image || null,
      options: [
        { key: 'A', text: q.options?.[0]?.text || '', color: '#e21b3c' },
        { key: 'B', text: q.options?.[1]?.text || '', color: '#1368ce' },
        { key: 'C', text: q.options?.[2]?.text || '', color: '#d89e00' },
        { key: 'D', text: q.options?.[3]?.text || '', color: '#26890c' },
      ],
      correctAnswer: q.correctAnswer || 'A',
      timeLimit: q.timeLimit || 20,
      points: q.points || 1000,
    })),
    settings: {
      defaultTimeLimit: quizData.settings?.defaultTimeLimit || 20,
      shuffleQuestions: quizData.settings?.shuffleQuestions || false,
    },
    totalQuestions: (quizData.questions || []).length,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const db = getDb();
  if (db) {
    try {
      await db.collection('quizzes').doc(quiz.id).set({
        ...quiz,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    } catch (err) {
      logger.warn('Failed to save quiz to Firestore:', err.message);
    }
  }

  localQuizzes.set(quiz.id, quiz);
  logger.info(`📝 Quiz created: "${quiz.title}" (${quiz.totalQuestions} questions)`);
  return quiz;
}

/**
 * Get a quiz by ID.
 */
async function getQuiz(quizId) {
  // Check local cache
  if (localQuizzes.has(quizId)) {
    return localQuizzes.get(quizId);
  }

  const db = getDb();
  if (db) {
    try {
      const doc = await db.collection('quizzes').doc(quizId).get();
      if (doc.exists) {
        const quiz = { id: doc.id, ...doc.data() };
        localQuizzes.set(quiz.id, quiz);
        return quiz;
      }
    } catch (err) {
      logger.warn('Failed to fetch quiz from Firestore:', err.message);
    }
  }

  return null;
}

/**
 * Get all quizzes for a teacher.
 */
async function getQuizzesByTeacher(teacherId) {
  const db = getDb();
  if (db) {
    try {
      const snapshot = await db.collection('quizzes')
        .where('teacherId', '==', teacherId)
        .orderBy('updatedAt', 'desc')
        .get();

      const quizzes = [];
      snapshot.forEach(doc => {
        const quiz = { id: doc.id, ...doc.data() };
        localQuizzes.set(quiz.id, quiz);
        quizzes.push(quiz);
      });
      return quizzes;
    } catch (err) {
      logger.warn('Failed to fetch quizzes from Firestore:', err.message);
    }
  }

  // Fallback: return local quizzes for teacher
  return Array.from(localQuizzes.values())
    .filter(q => q.teacherId === teacherId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

/**
 * Update a quiz.
 */
async function updateQuiz(quizId, teacherId, updates) {
  const existing = await getQuiz(quizId);
  if (!existing) return null;
  if (existing.teacherId !== teacherId) return null;

  const updated = {
    ...existing,
    title: updates.title ?? existing.title,
    description: updates.description ?? existing.description,
    settings: { ...existing.settings, ...(updates.settings || {}) },
    updatedAt: Date.now(),
  };

  if (updates.questions) {
    updated.questions = updates.questions.map((q, idx) => ({
      index: idx,
      text: q.text || '',
      image: q.image || null,
      options: [
        { key: 'A', text: q.options?.[0]?.text || '', color: '#e21b3c' },
        { key: 'B', text: q.options?.[1]?.text || '', color: '#1368ce' },
        { key: 'C', text: q.options?.[2]?.text || '', color: '#d89e00' },
        { key: 'D', text: q.options?.[3]?.text || '', color: '#26890c' },
      ],
      correctAnswer: q.correctAnswer || 'A',
      timeLimit: q.timeLimit || updated.settings.defaultTimeLimit,
      points: q.points || 1000,
    }));
    updated.totalQuestions = updated.questions.length;
  }

  localQuizzes.set(quizId, updated);

  const db = getDb();
  if (db) {
    try {
      await db.collection('quizzes').doc(quizId).update({
        ...updated,
        updatedAt: new Date(),
      });
    } catch (err) {
      logger.warn('Failed to update quiz in Firestore:', err.message);
    }
  }

  logger.info(`📝 Quiz updated: "${updated.title}"`);
  return updated;
}

/**
 * Delete a quiz.
 */
async function deleteQuiz(quizId, teacherId) {
  const existing = await getQuiz(quizId);
  if (!existing) return false;
  if (existing.teacherId !== teacherId) return false;

  localQuizzes.delete(quizId);

  const db = getDb();
  if (db) {
    try {
      await db.collection('quizzes').doc(quizId).delete();
    } catch (err) {
      logger.warn('Failed to delete quiz from Firestore:', err.message);
    }
  }

  logger.info(`🗑️  Quiz deleted: "${existing.title}"`);
  return true;
}

module.exports = {
  createQuiz,
  getQuiz,
  getQuizzesByTeacher,
  updateQuiz,
  deleteQuiz,
};
