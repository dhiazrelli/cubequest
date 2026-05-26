import useGameStore from '../store/gameStore';

export default function LobbyDisplay() {
  const pin = useGameStore(s => s.pin);
  const cubes = useGameStore(s => s.cubes);
  const totalCubes = useGameStore(s => s.totalCubes);
  const quizTitle = useGameStore(s => s.quizTitle);

  return (
    <div className="screen lobby">
      <div className="lobby__pin-box animate-bounce-in">
        <p className="lobby__pin-label">Session PIN</p>
        <h1 className="lobby__pin">{pin}</h1>
      </div>

      {quizTitle && (
        <h2 style={{ fontSize: '1.8rem', fontWeight: 700, marginBottom: '2rem', opacity: 0.9 }}
            className="animate-slide-up">
          {quizTitle}
        </h2>
      )}

      <div className="lobby__cubes stagger-children">
        {cubes.map((cube, i) => (
          <div key={cube.cubeId} className="lobby__cube-chip animate-scale-in">
            {cube.teamName}
          </div>
        ))}
      </div>

      <p className="lobby__counter animate-slide-up">
        {totalCubes} {totalCubes === 1 ? 'cube' : 'cubes'} connected
      </p>

      <p className="lobby__waiting">
        Waiting for teacher to start...
      </p>
    </div>
  );
}
