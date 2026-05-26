import { useEffect } from 'react';
import useGameStore from '../store/gameStore';
import confetti from 'canvas-confetti';

const PLACE_COLORS = {
  1: { bg: 'linear-gradient(180deg, #ffd700, #cc9400)', border: '#ffd700' },
  2: { bg: 'linear-gradient(180deg, #c0c0c0, #888)', border: '#c0c0c0' },
  3: { bg: 'linear-gradient(180deg, #cd7f32, #8b5a2b)', border: '#cd7f32' },
};

export default function Podium() {
  const top3 = useGameStore(s => s.top3);

  useEffect(() => {
    // Fire confetti 🎉
    const duration = 5000;
    const end = Date.now() + duration;

    const frame = () => {
      confetti({
        particleCount: 4,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.7 },
        colors: ['#ffd700', '#e21b3c', '#1368ce', '#26890c', '#d89e00'],
      });
      confetti({
        particleCount: 4,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.7 },
        colors: ['#ffd700', '#e21b3c', '#1368ce', '#26890c', '#d89e00'],
      });

      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  }, []);

  // Reorder for podium display: 2nd, 1st, 3rd
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean);
  const blockHeights = [150, 200, 110];
  const ranks = [2, 1, 3];

  return (
    <div className="screen">
      <h1 className="podium__title animate-bounce-in">🏆 Final Results!</h1>

      <div className="podium">
        {podiumOrder.map((entry, i) => {
          if (!entry) return null;
          const rank = ranks[i];
          const color = PLACE_COLORS[rank];
          return (
            <div key={entry.cubeId} className="podium__place animate-slide-up" style={{ animationDelay: `${i * 200}ms` }}>
              <div
                className="podium__avatar"
                style={{ background: color.bg, borderColor: color.border }}
              >
                {rank === 1 ? '👑' : rank === 2 ? '🥈' : '🥉'}
              </div>
              <div className="podium__name">{entry.teamName}</div>
              <div className="podium__score">{entry.score?.toLocaleString()} pts</div>
              <div
                className={`podium__block podium__block--${rank}`}
                style={{ height: `${blockHeights[i]}px` }}
              >
                {rank}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
