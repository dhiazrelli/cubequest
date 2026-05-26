import { useState, useEffect } from 'react';
import useGameStore from '../store/gameStore';

export default function GetReady() {
  const questionIndex = useGameStore(s => s.questionIndex);
  const totalQuestions = useGameStore(s => s.totalQuestions);
  const [count, setCount] = useState(3);

  useEffect(() => {
    if (count <= 0) return;
    const timer = setTimeout(() => setCount(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [count]);

  return (
    <div className="screen getready">
      <p className="getready__question-num animate-slide-up">
        Question {questionIndex + 1} of {totalQuestions}
      </p>

      <div className="animate-bounce-in" key={count}>
        {count > 0 ? (
          <h1 className="getready__text" style={{ fontSize: '12rem' }}>{count}</h1>
        ) : (
          <h1 className="getready__text">Get Ready! 🎯</h1>
        )}
      </div>
    </div>
  );
}
