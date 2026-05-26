import { create } from 'zustand';
import api from '../services/api';

const useSessionStore = create((set) => ({
  currentSession: null,
  cubes: [],
  leaderboard: [],
  progress: null,
  questionData: null,
  loading: false,
  error: null,

  createSession: async (quizId) => {
    set({ loading: true });
    try {
      const res = await api.post('/sessions', { quizId });
      set({ currentSession: res.data.session, loading: false, cubes: [], leaderboard: [] });
      return res.data.session;
    } catch (err) {
      set({ error: err.message, loading: false });
      return null;
    }
  },

  setSession: (session) => set({ currentSession: session }),

  updateCubes: (cubes, totalCubes) => set({ cubes, totalCubes }),

  updateProgress: (progress) => set({ progress }),

  updateLeaderboard: (leaderboard) => set({ leaderboard }),

  setQuestionData: (data) => set({ questionData: data }),

  reset: () => set({
    currentSession: null,
    cubes: [],
    leaderboard: [],
    progress: null,
    questionData: null,
    loading: false,
    error: null,
  }),
}));

export default useSessionStore;
