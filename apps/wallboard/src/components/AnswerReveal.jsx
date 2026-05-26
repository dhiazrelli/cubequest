import useGameStore from '../store/gameStore';

const COLORS = { A: '#e21b3c', B: '#1368ce', C: '#d89e00', D: '#26890c' };
const ICONS = { A: '▲', B: '◆', C: '●', D: '■' };

export default function AnswerReveal() {
  const question = useGameStore(s => s.currentQuestion);
  const correctAnswer = useGameStore(s => s.correctAnswer);
  const breakdown = useGameStore(s => s.breakdown);

  if (!question || !correctAnswer) return null;

  const maxCount = Math.max(breakdown.A, breakdown.B, breakdown.C, breakdown.D, 1);

  return (
    <div className="screen question-screen">
      <h1 className="question__text" style={{ fontSize: '2.2rem', marginBottom: '20px' }}>
        {question.text}
      </h1>

      {/* Answer cards with correct/wrong styling */}
      <div className="answer-grid stagger-children" style={{ maxHeight: '200px', marginBottom: '20px' }}>
        {question.options.map((opt) => {
          const isCorrect = opt.key === correctAnswer;
          return (
            <div
              key={opt.key}
              className={`answer-card answer-card--${opt.key} ${isCorrect ? 'answer-card--correct' : 'answer-card--wrong'} animate-scale-in`}
            >
              <span className="answer-card__icon">{ICONS[opt.key]}</span>
              <span className="answer-card__text">{opt.text}</span>
              {isCorrect && <span style={{ fontSize: '2rem' }}>✓</span>}
            </div>
          );
        })}
      </div>

      {/* Breakdown bars */}
      <div className="reveal-bar animate-slide-up" style={{ marginTop: '10px' }}>
        {['A', 'B', 'C', 'D'].map((key) => {
          const count = breakdown[key] || 0;
          const height = (count / maxCount) * 180;
          return (
            <div key={key} className="reveal-bar__item">
              <span className="reveal-bar__count">{count}</span>
              <div
                className="reveal-bar__bar"
                style={{
                  height: `${height}px`,
                  backgroundColor: COLORS[key],
                  opacity: key === correctAnswer ? 1 : 0.4,
                }}
              />
              <span className="reveal-bar__label">{ICONS[key]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
