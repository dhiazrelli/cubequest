import { create } from 'zustand';

/**
 * Wallboard game state store.
 * Manages the entire game lifecycle from join → lobby → play → podium.
 */
const useGameStore = create((set, get) => ({
  // Connection state
  connected: false,

  // Session
  pin: null,
  phase: 'join', // join | lobby | getready | question | reveal | leaderboard | podium
  quizTitle: '',
  totalQuestions: 0,

  // Lobby
  cubes: [],
  totalCubes: 0,

  // Current question
  currentQuestion: null,
  questionIndex: -1,
  timeLimit: 20,
  timeRemaining: 20,

  // Live answers
  liveAnswers: { totalAnswered: 0, totalCubes: 0, counts: { A: 0, B: 0, C: 0, D: 0 } },

  // Reveal
  correctAnswer: null,
  breakdown: null,

  // Leaderboard
  rankings: [],

  // Podium
  top3: [],
  fullRankings: [],

  // Actions
  setConnected: (connected) => set({ connected }),
  setPin: (pin) => set({ pin }),

  joinSession: (sessionData) => set({
    phase: 'lobby',
    pin: sessionData.pin,
    quizTitle: sessionData.quizTitle,
    totalQuestions: sessionData.totalQuestions,
    cubes: sessionData.cubes || [],
    totalCubes: (sessionData.cubes || []).length,
  }),

  updateLobby: (data) => set({
    cubes: data.cubes || [],
    totalCubes: data.totalCubes || 0,
  }),

  showGetReady: (data) => set({
    phase: 'getready',
    questionIndex: data.questionIndex,
  }),

  displayQuestion: (data) => set({
    phase: 'question',
    currentQuestion: data,
    questionIndex: data.questionIndex,
    timeLimit: data.timeLimit,
    timeRemaining: data.timeLimit,
    liveAnswers: { totalAnswered: 0, totalCubes: get().totalCubes, counts: { A: 0, B: 0, C: 0, D: 0 } },
    correctAnswer: null,
    breakdown: null,
  }),

  updateTimer: (remaining) => set({ timeRemaining: remaining }),

  updateLiveAnswers: (data) => set({ liveAnswers: data }),

  revealAnswer: (data) => set({
    phase: 'reveal',
    correctAnswer: data.correctAnswer,
    breakdown: data.breakdown,
  }),

  showLeaderboard: (data) => set({
    phase: 'leaderboard',
    rankings: data.rankings || [],
  }),

  showPodium: (data) => set({
    phase: 'podium',
    top3: data.top3 || [],
    fullRankings: data.fullRankings || [],
  }),

  sessionStarted: (data) => set({
    phase: 'getready',
    totalQuestions: data.totalQuestions,
    totalCubes: data.totalCubes,
    questionIndex: 0,
  }),

  reset: () => set({
    connected: false,
    pin: null,
    phase: 'join',
    quizTitle: '',
    totalQuestions: 0,
    cubes: [],
    totalCubes: 0,
    currentQuestion: null,
    questionIndex: -1,
    timeLimit: 20,
    timeRemaining: 20,
    liveAnswers: { totalAnswered: 0, totalCubes: 0, counts: { A: 0, B: 0, C: 0, D: 0 } },
    correctAnswer: null,
    breakdown: null,
    rankings: [],
    top3: [],
    fullRankings: [],
  }),
}));

export default useGameStore;
