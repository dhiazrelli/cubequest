import { useState, useEffect, useMemo } from 'react';
import socket from './services/socket';
import useGameStore from './store/gameStore';
import JoinScreen from './components/JoinScreen';
import LobbyDisplay from './components/LobbyDisplay';
import GetReady from './components/GetReady';
import QuestionDisplay from './components/QuestionDisplay';
import AnswerReveal from './components/AnswerReveal';
import Leaderboard from './components/Leaderboard';
import Podium from './components/Podium';

function Particles() {
  const particles = useMemo(() =>
    Array.from({ length: 30 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 20,
      duration: 15 + Math.random() * 20,
      size: 3 + Math.random() * 6,
    }))
  , []);

  return (
    <div className="particles">
      {particles.map(p => (
        <div
          key={p.id}
          className="particle"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
          }}
        />
      ))}
    </div>
  );
}

export default function App() {
  const phase = useGameStore(s => s.phase);
  const store = useGameStore();

  useEffect(() => {
    // Connect socket
    socket.connect();

    // Wallboard-specific events
    socket.on('wallboard:joined', (data) => {
      if (data.success) store.joinSession(data.session);
    });

    socket.on('wallboard:error', (data) => {
      alert(data.error || 'Failed to join session');
    });

    socket.on('lobby:update', (data) => store.updateLobby(data));

    socket.on('session:started', (data) => store.sessionStarted(data));

    socket.on('question:getready', (data) => store.showGetReady(data));

    socket.on('question:display', (data) => {
      store.displayQuestion(data);
    });

    socket.on('timer:tick', (data) => store.updateTimer(data.remaining));

    socket.on('answers:live', (data) => store.updateLiveAnswers(data));

    socket.on('question:reveal', (data) => {
      store.revealAnswer(data);
      // Auto-show leaderboard after 5 seconds
      setTimeout(() => {
        if (useGameStore.getState().phase === 'reveal') {
          // leaderboard will be set by the server event
        }
      }, 5000);
    });

    socket.on('leaderboard:update', (data) => {
      // Show leaderboard after a brief delay to let reveal sink in
      setTimeout(() => store.showLeaderboard(data), 4000);
    });

    socket.on('session:podium', (data) => store.showPodium(data));

    socket.on('session:paused', () => {
      // Could show a "paused" overlay
    });

    socket.on('connect', () => store.setConnected(true));
    socket.on('disconnect', () => store.setConnected(false));

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, []);

  const joinSession = (pin) => {
    socket.emit('wallboard:join', { pin });
  };

  const renderPhase = () => {
    switch (phase) {
      case 'join':
        return <JoinScreen onJoin={joinSession} />;
      case 'lobby':
        return <LobbyDisplay />;
      case 'getready':
        return <GetReady />;
      case 'question':
        return <QuestionDisplay />;
      case 'reveal':
        return <AnswerReveal />;
      case 'leaderboard':
        return <Leaderboard />;
      case 'podium':
        return <Podium />;
      default:
        return <JoinScreen onJoin={joinSession} />;
    }
  };

  return (
    <>
      <Particles />
      <div style={{ position: 'relative', zIndex: 1 }}>
        {renderPhase()}
      </div>
    </>
  );
}
