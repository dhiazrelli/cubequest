// Session states
const SESSION_STATES = {
  CREATED: 'CREATED',
  LOBBY: 'LOBBY',
  ACTIVE: 'ACTIVE',
  QUESTION_ACTIVE: 'QUESTION_ACTIVE',
  QUESTION_REVIEW: 'QUESTION_REVIEW',
  PAUSED: 'PAUSED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
};

// Answer keys
const ANSWERS = ['A', 'B', 'C', 'D'];

// Answer colors
const ANSWER_COLORS = {
  A: '#e21b3c',
  B: '#1368ce',
  C: '#d89e00',
  D: '#26890c',
};

// Scoring
const MAX_POINTS_PER_QUESTION = 1000;
const DEFAULT_TIME_LIMIT = 20; // seconds

// Session
const SESSION_PIN_LENGTH = 6;
const SESSION_TTL_HOURS = 24;

// Client types
const CLIENT_TYPES = {
  CUBE: 'cube',
  GATEWAY: 'gateway',
  DASHBOARD: 'dashboard',
  WALLBOARD: 'wallboard',
  TEACHER_CUBE: 'teacher_cube',
};

module.exports = {
  SESSION_STATES,
  ANSWERS,
  ANSWER_COLORS,
  MAX_POINTS_PER_QUESTION,
  DEFAULT_TIME_LIMIT,
  SESSION_PIN_LENGTH,
  SESSION_TTL_HOURS,
  CLIENT_TYPES,
};
