import useGameStore from '../store/gameStore';

const ICONS = { A: '▲', B: '◆', C: '●', D: '■' };

export default function QuestionDisplay() {
  const question = useGameStore(s => s.currentQuestion);
  const questionIndex = useGameStore(s => s.questionIndex);
  const totalQuestions = useGameStore(s => s.totalQuestions);
  const timeRemaining = useGameStore(s => s.timeRemaining);
  const timeLimit = useGameStore(s => s.timeLimit);
  const liveAnswers = useGameStore(s => s.liveAnswers);

  if (!question) return null;

  const timerPercent = (timeRemaining / timeLimit) * 100;
  const isWarning = timeRemaining <= 5;

  return (
    <div className="screen question-screen">
      <div className="question__header">
        <span className="question__counter">
          {questionIndex + 1} / {totalQuestions}
        </span>
      </div>

      {/* Timer */}
      <div className="timer__seconds-container" style={{ marginBottom: '8px' }}>
        <span className={`timer__seconds ${isWarning ? 'timer__seconds--warning' : ''}`}>
          {timeRemaining}
        </span>
      </div>

      <div className="timer-container">
        <div className="timer-bar">
          <div
            className={`timer-bar__fill ${isWarning ? 'timer-bar__fill--warning' : ''}`}
            style={{ width: `${timerPercent}%` }}
          />
        </div>
      </div>

      {/* Question Text */}
      <h1 className="question__text animate-bounce-in">
        {question.text}
      </h1>

      {/* Question Image */}
      {question.image && (
        <img className="question__image animate-scale-in" src={question.image} alt="Question" />
      )}

      {/* Answer Grid */}
      <div className="answer-grid stagger-children">
        {question.options.map((opt) => (
          <div key={opt.key} className={`answer-card answer-card--${opt.key} animate-scale-in`}>
            <span className="answer-card__icon">{ICONS[opt.key]}</span>
            <span className="answer-card__text">{opt.text}</span>
          </div>
        ))}
      </div>

      {/* Live answer counter */}
      <div className="live-answers">
        <span className="live-answers__icon">✅</span>
        <span>{liveAnswers.totalAnswered} / {liveAnswers.totalCubes || useGameStore.getState().totalCubes} answered</span>
      </div>
    </div>
  );
}
