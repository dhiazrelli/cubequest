const quizService = require('./quizService');
const sessionService = require('./sessionService');
const logger = require('../utils/logger');

/**
 * Demo data seeder and cube simulator.
 * Seeds sample quizzes on startup and can simulate cube behavior
 * for full end-to-end demos without real hardware.
 */

const DEMO_QUIZZES = [
  {
    title: 'Science: The Solar System',
    description: 'Test your knowledge about planets and space!',
    settings: { defaultTimeLimit: 20 },
    questions: [
      {
        text: 'Which planet is closest to the Sun?',
        options: [
          { key: 'A', text: 'Mercury' },
          { key: 'B', text: 'Venus' },
          { key: 'C', text: 'Earth' },
          { key: 'D', text: 'Mars' },
        ],
        correctAnswer: 'A',
        timeLimit: 20,
        points: 1000,
      },
      {
        text: 'What is the largest planet in our solar system?',
        options: [
          { key: 'A', text: 'Saturn' },
          { key: 'B', text: 'Jupiter' },
          { key: 'C', text: 'Neptune' },
          { key: 'D', text: 'Uranus' },
        ],
        correctAnswer: 'B',
        timeLimit: 20,
        points: 1000,
      },
      {
        text: 'How many moons does Earth have?',
        options: [
          { key: 'A', text: '0' },
          { key: 'B', text: '1' },
          { key: 'C', text: '2' },
          { key: 'D', text: '3' },
        ],
        correctAnswer: 'B',
        timeLimit: 15,
        points: 1000,
      },
      {
        text: 'Which planet is known as the Red Planet?',
        options: [
          { key: 'A', text: 'Venus' },
          { key: 'B', text: 'Jupiter' },
          { key: 'C', text: 'Mars' },
          { key: 'D', text: 'Saturn' },
        ],
        correctAnswer: 'C',
        timeLimit: 15,
        points: 1000,
      },
      {
        text: 'What is the hottest planet in our solar system?',
        options: [
          { key: 'A', text: 'Mercury' },
          { key: 'B', text: 'Venus' },
          { key: 'C', text: 'Mars' },
          { key: 'D', text: 'Jupiter' },
        ],
        correctAnswer: 'B',
        timeLimit: 20,
        points: 1000,
      },
    ],
  },
  {
    title: 'Math: Quick Mental Math',
    description: 'Speed test your arithmetic skills!',
    settings: { defaultTimeLimit: 15 },
    questions: [
      {
        text: 'What is 7 × 8?',
        options: [
          { key: 'A', text: '54' },
          { key: 'B', text: '56' },
          { key: 'C', text: '58' },
          { key: 'D', text: '64' },
        ],
        correctAnswer: 'B',
        timeLimit: 10,
        points: 1000,
      },
      {
        text: 'What is 144 ÷ 12?',
        options: [
          { key: 'A', text: '10' },
          { key: 'B', text: '11' },
          { key: 'C', text: '12' },
          { key: 'D', text: '14' },
        ],
        correctAnswer: 'C',
        timeLimit: 10,
        points: 1000,
      },
      {
        text: 'What is 25% of 200?',
        options: [
          { key: 'A', text: '25' },
          { key: 'B', text: '40' },
          { key: 'C', text: '50' },
          { key: 'D', text: '75' },
        ],
        correctAnswer: 'C',
        timeLimit: 15,
        points: 1000,
      },
      {
        text: 'What is the square root of 169?',
        options: [
          { key: 'A', text: '11' },
          { key: 'B', text: '12' },
          { key: 'C', text: '13' },
          { key: 'D', text: '14' },
        ],
        correctAnswer: 'C',
        timeLimit: 15,
        points: 1000,
      },
    ],
  },
  {
    title: 'History: World Events',
    description: 'How well do you know world history?',
    settings: { defaultTimeLimit: 25 },
    questions: [
      {
        text: 'In which year did World War II end?',
        options: [
          { key: 'A', text: '1943' },
          { key: 'B', text: '1944' },
          { key: 'C', text: '1945' },
          { key: 'D', text: '1946' },
        ],
        correctAnswer: 'C',
        timeLimit: 20,
        points: 1000,
      },
      {
        text: 'Who was the first person to walk on the Moon?',
        options: [
          { key: 'A', text: 'Buzz Aldrin' },
          { key: 'B', text: 'Neil Armstrong' },
          { key: 'C', text: 'Yuri Gagarin' },
          { key: 'D', text: 'John Glenn' },
        ],
        correctAnswer: 'B',
        timeLimit: 20,
        points: 1000,
      },
      {
        text: 'Which ancient wonder was located in Egypt?',
        options: [
          { key: 'A', text: 'Colossus of Rhodes' },
          { key: 'B', text: 'Hanging Gardens' },
          { key: 'C', text: 'Great Pyramid of Giza' },
          { key: 'D', text: 'Temple of Artemis' },
        ],
        correctAnswer: 'C',
        timeLimit: 25,
        points: 1000,
      },
    ],
  },
];

// Simulated cube teams
const DEMO_CUBES = [
  { cubeId: 'CUBE_01', teamName: '🚀 Rocket Stars' },
  { cubeId: 'CUBE_02', teamName: '🐉 Dragon Squad' },
  { cubeId: 'CUBE_03', teamName: '⚡ Thunder Bolts' },
  { cubeId: 'CUBE_04', teamName: '🦁 Lion Kings' },
  { cubeId: 'CUBE_05', teamName: '🌟 Super Novas' },
];

/**
 * Seed demo quizzes into the in-memory store.
 */
async function seedDemoQuizzes() {
  logger.info('🌱 Seeding demo quizzes...');

  for (const quizData of DEMO_QUIZZES) {
    await quizService.createQuiz('dev-user', quizData);
  }

  logger.info(`✅ Seeded ${DEMO_QUIZZES.length} demo quizzes`);
}

/**
 * Simulate cubes joining a session.
 * Used for demo/testing without real ESP32 hardware.
 */
function simulateCubeJoins(pin, io, count = 5) {
  const cubes = DEMO_CUBES.slice(0, count);
  let delay = 500;

  cubes.forEach((cube, i) => {
    setTimeout(() => {
      sessionService.addCube(pin, cube.cubeId, cube.teamName, `sim-socket-${cube.cubeId}`);

      const connectedCubes = sessionService.getConnectedCubes(pin);

      io.to(`dashboard:${pin}`).emit('session:cubeJoined', {
        cubeId: cube.cubeId,
        teamName: cube.teamName,
        totalCubes: connectedCubes.length,
        cubes: connectedCubes,
      });

      io.to(`wallboard:${pin}`).emit('lobby:update', {
        cubes: connectedCubes,
        totalCubes: connectedCubes.length,
      });

      logger.info(`🤖 Simulated cube join: ${cube.teamName}`);
    }, delay * (i + 1));
  });
}

/**
 * Simulate cubes answering the current question.
 * Each simulated cube answers with random timing and some get it wrong.
 */
function simulateCubeAnswers(pin, io) {
  const session = sessionService.getSession(pin);
  if (!session) return;

  const qIdx = session.currentQuestionIndex;
  const question = session.quiz.questions[qIdx];
  if (!question) return;

  const answers = ['A', 'B', 'C', 'D'];
  const connectedCubes = sessionService.getConnectedCubes(pin);

  connectedCubes.forEach((cube, i) => {
    // Random delay between 1-8 seconds (simulates real human response time)
    const delay = 1000 + Math.random() * 7000;

    setTimeout(() => {
      // 60% chance of correct answer, 40% chance of random
      const isCorrectChance = Math.random() < 0.6;
      let answer;
      if (isCorrectChance) {
        answer = question.correctAnswer;
      } else {
        answer = answers[Math.floor(Math.random() * 4)];
      }

      const gameEngine = require('./gameEngine');
      const result = gameEngine.processAnswer(pin, cube.cubeId, answer, io);

      if (result.error) {
        // Question may have ended already
        return;
      }

      logger.info(`🤖 Simulated answer: ${cube.teamName} → ${answer} (${result.isCorrect ? '✅' : '❌'})`);
    }, delay);
  });
}

module.exports = {
  seedDemoQuizzes,
  simulateCubeJoins,
  simulateCubeAnswers,
  DEMO_CUBES,
  DEMO_QUIZZES,
};
