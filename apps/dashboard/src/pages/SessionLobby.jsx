import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import socket from '../services/socket';
import api from '../services/api';
import useSessionStore from '../store/sessionStore';

export default function SessionLobby() {
  const { pin } = useParams();
  const navigate = useNavigate();
  const { cubes, currentSession } = useSessionStore();
  const updateCubes = useSessionStore(s => s.updateCubes);

  useEffect(() => {
    socket.connect();
    socket.emit('dashboard:join', { pin });

    socket.on('dashboard:joined', (data) => {
      if (data.success) {
        useSessionStore.setState({
          currentSession: data.session,
          cubes: data.session.cubes || [],
        });
      }
    });

    socket.on('session:cubeJoined', (data) => {
      updateCubes(data.cubes, data.totalCubes);
    });

    socket.on('session:cubeLeft', (data) => {
      updateCubes(data.cubes, data.totalCubes);
    });

    socket.on('session:started', () => {
      navigate(`/sessions/${pin}/live`);
    });

    socket.on('dashboard:error', (data) => {
      alert(data.error);
      navigate('/quizzes');
    });

    return () => {
      socket.removeAllListeners();
    };
  }, [pin]);

  const handleStart = () => {
    if (cubes.length === 0) {
      alert('Add some cubes first! Click "Simulate 5 Cubes" for demo.');
      return;
    }
    socket.emit('session:start', { sessionId: pin });
  };

  const handleSimulateCubes = async () => {
    try {
      await api.post('/demo/simulate-cubes', { pin, count: 5 });
    } catch (err) {
      console.error('Failed to simulate cubes:', err);
    }
  };

  return (
    <div className="animate-in">
      <div className="session-lobby">
        <h1 className="page-title" style={{ marginBottom: 24 }}>Session Lobby</h1>

        <div className="session-pin">
          <p className="session-pin__label">Session PIN</p>
          <h2 className="session-pin__value">{pin}</h2>
          <p style={{ color: 'var(--cq-gray)', marginTop: 8, fontSize: '0.9rem' }}>
            Share this PIN or simulate cubes for demo
          </p>
        </div>

        <div style={{ marginBottom: 24 }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 12 }}>
            Connected Cubes ({cubes.length})
          </h3>
          {cubes.length > 0 ? (
            <div className="cube-list">
              {cubes.map(c => (
                <div key={c.cubeId} className="cube-chip">
                  🟦 {c.teamName}
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--cq-gray)', fontStyle: 'italic' }}>
              No cubes connected yet...
            </p>
          )}
        </div>

        {/* Demo: Simulate cubes button */}
        <button
          className="btn btn--gold btn--full"
          onClick={handleSimulateCubes}
          style={{ marginBottom: 12 }}
        >
          🤖 Simulate 5 Cubes (Demo)
        </button>

        <button
          className="btn btn--success btn--large btn--full"
          onClick={handleStart}
          disabled={cubes.length === 0}
          style={{ opacity: cubes.length === 0 ? 0.5 : 1 }}
        >
          🚀 Start Quiz ({cubes.length} cubes)
        </button>

        <button
          className="btn btn--outline"
          style={{ marginTop: 12, width: '100%' }}
          onClick={() => navigate('/quizzes')}
        >
          Cancel Session
        </button>
      </div>
    </div>
  );
}
