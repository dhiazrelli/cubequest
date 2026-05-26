const { MAX_POINTS_PER_QUESTION } = require('../utils/constants');

/**
 * Calculate score for an answer.
 * Formula mirrors Kahoot: faster correct answers earn more points.
 * 
 * score = maxPoints × (1 - (responseTime / timeLimit) × 0.5)
 * 
 * This means:
 *   - Fastest correct answer gets ~100% of max points
 *   - Slowest correct answer gets ~50% of max points
 *   - Wrong answers always get 0
 *
 * @param {boolean} isCorrect - Whether the answer was correct
 * @param {number} responseTimeMs - Time taken to answer in milliseconds
 * @param {number} timeLimitMs - Total time allowed in milliseconds
 * @param {number} maxPoints - Maximum points for this question
 * @returns {number} Calculated score (integer)
 */
function calculateScore(isCorrect, responseTimeMs, timeLimitMs, maxPoints = MAX_POINTS_PER_QUESTION) {
  if (!isCorrect) return 0;

  // Clamp response time
  const clampedTime = Math.max(0, Math.min(responseTimeMs, timeLimitMs));

  // Speed factor: 1.0 (instant) to 0.5 (at time limit)
  const speedFactor = 1 - (clampedTime / timeLimitMs) * 0.5;

  return Math.round(maxPoints * speedFactor);
}

/**
 * Generate a streak bonus for consecutive correct answers.
 * @param {number} streak - Number of consecutive correct answers
 * @returns {number} Bonus points
 */
function getStreakBonus(streak) {
  if (streak < 2) return 0;
  if (streak === 2) return 100;
  if (streak === 3) return 200;
  if (streak === 4) return 300;
  return 500; // 5+ streak
}

module.exports = { calculateScore, getStreakBonus };
