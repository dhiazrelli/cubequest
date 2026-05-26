import useGameStore from '../store/gameStore';

const RANK_EMOJIS = ['🥇', '🥈', '🥉'];

export default function Leaderboard() {
  const rankings = useGameStore(s => s.rankings);

  return (
    <div className="screen">
      <div className="leaderboard">
        <h1 className="leaderboard__title animate-bounce-in">Leaderboard</h1>

        <div className="leaderboard__list stagger-children">
          {rankings.map((entry, i) => (
            <div key={entry.cubeId} className="leaderboard__item animate-slide-up">
              <span className="leaderboard__rank">
                {i < 3 ? RANK_EMOJIS[i] : `#${i + 1}`}
              </span>
              <span className="leaderboard__name">{entry.teamName}</span>
              <span className="leaderboard__score">{entry.score.toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
