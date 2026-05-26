import { create } from 'zustand';
import api from '../services/api';

const useQuizStore = create((set, get) => ({
  quizzes: [],
  currentQuiz: null,
  loading: false,
  error: null,

  fetchQuizzes: async () => {
    set({ loading: true });
    try {
      const res = await api.get('/quizzes');
      set({ quizzes: res.data.quizzes || [], loading: false });
    } catch (err) {
      set({ error: err.message, loading: false });
    }
  },

  fetchQuiz: async (id) => {
    set({ loading: true });
    try {
      const res = await api.get(`/quizzes/${id}`);
      set({ currentQuiz: res.data.quiz, loading: false });
      return res.data.quiz;
    } catch (err) {
      set({ error: err.message, loading: false });
      return null;
    }
  },

  createQuiz: async (quizData) => {
    set({ loading: true });
    try {
      const res = await api.post('/quizzes', quizData);
      const quiz = res.data.quiz;
      set((s) => ({ quizzes: [quiz, ...s.quizzes], currentQuiz: quiz, loading: false }));
      return quiz;
    } catch (err) {
      set({ error: err.message, loading: false });
      return null;
    }
  },

  updateQuiz: async (id, updates) => {
    set({ loading: true });
    try {
      const res = await api.put(`/quizzes/${id}`, updates);
      const quiz = res.data.quiz;
      set((s) => ({
        quizzes: s.quizzes.map(q => q.id === id ? quiz : q),
        currentQuiz: quiz,
        loading: false,
      }));
      return quiz;
    } catch (err) {
      set({ error: err.message, loading: false });
      return null;
    }
  },

  deleteQuiz: async (id) => {
    try {
      await api.delete(`/quizzes/${id}`);
      set((s) => ({
        quizzes: s.quizzes.filter(q => q.id !== id),
        currentQuiz: s.currentQuiz?.id === id ? null : s.currentQuiz,
      }));
      return true;
    } catch (err) {
      set({ error: err.message });
      return false;
    }
  },

  setCurrentQuiz: (quiz) => set({ currentQuiz: quiz }),
  clearError: () => set({ error: null }),
}));

export default useQuizStore;
