import { useState } from 'react';

export default function JoinScreen({ onJoin }) {
  const [pin, setPin] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (pin.length === 6) onJoin(pin);
  };

  return (
    <div className="screen join-screen">
      <h1 className="join-screen__logo animate-bounce-in">CubeQuest</h1>
      <p className="join-screen__subtitle animate-slide-up">Real-Time Classroom Quiz</p>

      <form className="join-screen__form animate-slide-up" onSubmit={handleSubmit}>
        <input
          className="join-screen__input"
          type="text"
          inputMode="numeric"
          maxLength={6}
          placeholder="PIN"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          autoFocus
        />
        <button
          className="join-screen__btn"
          type="submit"
          disabled={pin.length !== 6}
          style={{ opacity: pin.length === 6 ? 1 : 0.5 }}
        >
          Join
        </button>
      </form>
    </div>
  );
}
