import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import socket from '../services/socket';
import api from '../services/api';
import useSessionStore from '../store/sessionStore';

export default function SessionLive() {
  const { pin } = useParams();
  const navigate = useNavigate();
  const { progress, leaderboard, questionData } = useSessionStore();
  const [phase, setPhase] = useState('playing'); // playing | review | finished
  const [autoSimulate, setAutoSimulate] = useState(true);

  useEffect(() => {
    // Ensure socket is connected and joined
    if (!socket.connected) {
      socket.connect();
      socket.emit('dashboard:join', { pin });
    }

    socket.on('question:started', (data) => {
      setPhase('playing');
      useSessionStore.setState({ questionData: data, progress: null });

      // Auto-simulate cube answers in demo mode
      if (autoSimulate) {
        setTimeout(async () => {
          try {
            await api.post('/demo/simulate-answers', { pin });
          } catch (e) { /* ignore */ }
        }, 500);
      }
    });

    socket.on('session:progress', (data) => {
      useSessionStore.setState({ progress: data });
    });

    socket.on('question:ended', (data) => {
      setPhase('review');
      useSessionStore.setState({
        questionData: { ...useSessionStore.getState().questionData, ...data },
        leaderboard: data.leaderboard || [],
      });
    });

    socket.on('session:podium', (data) => {
      setPhase('finished');
      useSessionStore.setState({ leaderboard: data.fullRankings || data.top3 || [] });
    });

    return () => {
      socket.off('question:started');
      socket.off('session:progress');
      socket.off('question:ended');
      socket.off('session:podium');
    };
  }, [pin, autoSimulate]);

  const handleNext = () => {
    socket.emit('question:next', { sessionId: pin });
  };

  const handleEnd = () => {
    if (window.confirm('End the quiz now?')) {
      socket.emit('session:end', { sessionId: pin });
    }
  };

  const handleSimulateAnswers = async () => {
    try {
      await api.post('/demo/simulate-answers', { pin });
    } catch (e) { /* ignore */ }
  };

  return (
    <div className="animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Live Session</h1>
          <p className="page-subtitle">PIN: {pin}</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {phase === 'playing' && (
            <button className="btn btn--gold" onClick={handleSimulateAnswers}
              style={{ fontSize: '0.85rem', padding: '10px 16px' }}>
              🤖 Simulate Answers
            </button>
          )}
          {phase === 'review' && (
            <button className="btn btn--primary btn--large" onClick={handleNext}>
              ▶ Next Question
            </button>
          )}
          <button className="btn btn--danger" onClick={handleEnd}>
            ⏹ End Quiz
          </button>
        </div>
      </div>

      {/* Demo mode toggle */}
      <div style={{
        background: 'rgba(255,215,0,0.1)', border: '1px solid rgba(255,215,0,0.2)',
        borderRadius: 12, padding: '10px 16px', marginBottom: 20, display: 'flex',
        alignItems: 'center', gap: 10, fontSize: '0.85rem',
      }}>
        <span>🤖</span>
        <span style={{ flex: 1 }}>Demo Mode: Auto-simulate cube answers</span>
        <button
          onClick={() => setAutoSimulate(!autoSimulate)}
          style={{
            background: autoSimulate ? 'var(--cq-green)' : 'var(--cq-gray)',
            border: 'none', borderRadius: 20, padding: '6px 16px', color: '#fff',
            fontWeight: 700, cursor: 'pointer', fontSize: '0.8rem',
          }}
        >
          {autoSimulate ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="live-panel">
        {/* Main area */}
        <div>
          {questionData && (
            <div className="live-question">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ color: 'var(--cq-gray)', fontWeight: 700 }}>
                  Q{(questionData.questionIndex || 0) + 1} / {questionData.totalQuestions}
                </span>
                {phase === 'review' && questionData.correctAnswer && (
                  <span style={{
                    background: 'var(--cq-green)', padding: '6px 16px', borderRadius: 8,
                    fontWeight: 800, fontSize: '0.9rem',
                  }}>
                    Correct: {questionData.correctAnswer}
                  </span>
                )}
              </div>
              <h2 className="live-question__text">{questionData.text}</h2>

              {/* Answer breakdown (during review) */}
              {phase === 'review' && questionData.breakdown && (
                <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
                  {['A', 'B', 'C', 'D'].map(k => {
                    const colors = { A: '#e21b3c', B: '#1368ce', C: '#d89e00', D: '#26890c' };
                    const isCorrect = k === questionData.correctAnswer;
                    return (
                      <div key={k} style={{
                        flex: 1, padding: '12px', borderRadius: 12,
                        background: colors[k], opacity: isCorrect ? 1 : 0.3,
                        textAlign: 'center', fontWeight: 800,
                      }}>
                        <div style={{ fontSize: '1.4rem' }}>{questionData.breakdown[k] || 0}</div>
                        <div style={{ fontSize: '0.8rem' }}>{k}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {!questionData && phase === 'playing' && (
            <div className="card" style={{ textAlign: 'center', padding: 48 }}>
              <div style={{ fontSize: '3rem', marginBottom: 16 }}>⏳</div>
              <h2 style={{ fontWeight: 800 }}>Waiting for first question...</h2>
              <p style={{ color: 'var(--cq-gray)', marginTop: 8 }}>The quiz is about to start!</p>
            </div>
          )}

          {/* Leaderboard */}
          {leaderboard.length > 0 && (
            <div style={{ marginTop: 20 }}>
              <h3 style={{ fontWeight: 800, marginBottom: 12 }}>
                {phase === 'finished' ? '🏆 Final Rankings' : '📊 Current Rankings'}
              </h3>
              {leaderboard.slice(0, 10).map((entry, i) => (
                <div key={entry.cubeId} className="card" style={{
                  display: 'flex', alignItems: 'center', gap: 16,
                  marginBottom: 8, padding: '12px 20px',
                }}>
                  <span style={{ fontWeight: 800, fontSize: '1.2rem', minWidth: 36 }}>
                    {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
                  </span>
                  <span style={{ flex: 1, fontWeight: 700 }}>{entry.teamName}</span>
                  <span style={{ fontWeight: 800, color: 'var(--cq-gold)' }}>
                    {entry.score?.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}

          {phase === 'finished' && (
            <button className="btn btn--gold btn--large btn--full" style={{ marginTop: 20 }}
              onClick={() => navigate('/quizzes')}>
              🏠 Back to Quizzes
            </button>
          )}
        </div>

        {/* Stats sidebar */}
        <div className="live-sidebar">
          <div className="live-stat">
            <div className="live-stat__value" style={{ color: 'var(--cq-blue)' }}>
              {progress ? `${progress.answered}/${progress.total}` : '—'}
            </div>
            <div className="live-stat__label">Answered</div>
          </div>
          <div className="live-stat">
            <div className="live-stat__value" style={{ color: 'var(--cq-green)' }}>
              {questionData ? `${(questionData.questionIndex || 0) + 1}` : '—'}
            </div>
            <div className="live-stat__label">Current Question</div>
          </div>
          <div className="live-stat">
            <div className="live-stat__value" style={{ color: 'var(--cq-gold)', fontSize: '1.2rem' }}>
              {leaderboard[0]?.teamName || '—'}
            </div>
            <div className="live-stat__label">Leading</div>
          </div>
          <div className="live-stat">
            <div className="live-stat__value">
              {phase === 'playing' ? '🟢' : phase === 'review' ? '📊' : '🏆'}
            </div>
            <div className="live-stat__label">
              {phase === 'playing' ? 'In Progress' : phase === 'review' ? 'Review' : 'Finished'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
