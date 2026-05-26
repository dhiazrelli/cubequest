import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useQuizStore from '../store/quizStore';
import useSessionStore from '../store/sessionStore';

export default function QuizList() {
  const { quizzes, fetchQuizzes, createQuiz, deleteQuiz, loading } = useQuizStore();
  const { createSession } = useSessionStore();
  const navigate = useNavigate();
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');

  useEffect(() => {
    fetchQuizzes();
  }, []);

  const handleCreate = async () => {
    if (!newTitle.trim()) return;
    const quiz = await createQuiz({
      title: newTitle.trim(),
      description: '',
      questions: [],
      settings: { defaultTimeLimit: 20 },
    });
    if (quiz) {
      setShowCreate(false);
      setNewTitle('');
      navigate(`/quizzes/${quiz.id}/edit`);
    }
  };

  const handlePlay = async (quizId) => {
    const session = await createSession(quizId);
    if (session) {
      navigate(`/sessions/${session.pin}/lobby`);
    }
  };

  const handleDelete = async (e, quizId) => {
    e.stopPropagation();
    if (window.confirm('Delete this quiz?')) {
      await deleteQuiz(quizId);
    }
  };

  return (
    <div className="animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Quizzes</h1>
          <p className="page-subtitle">Create and manage your quiz sessions</p>
        </div>
        <button className="btn btn--primary" onClick={() => setShowCreate(true)}>
          ➕ New Quiz
        </button>
      </div>

      {/* Create Quiz Modal */}
      {showCreate && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 1000,
        }}
          onClick={() => setShowCreate(false)}
        >
          <div className="card animate-in" style={{ width: 440, padding: 32 }} onClick={e => e.stopPropagation()}>
            <h2 style={{ marginBottom: 20, fontFamily: 'var(--cq-font-display)', fontSize: '1.6rem' }}>
              Create New Quiz
            </h2>
            <div className="form-group">
              <label className="form-label">Quiz Title</label>
              <input
                className="form-input"
                placeholder="e.g. Physics Chapter 5"
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                autoFocus
                onKeyDown={e => e.key === 'Enter' && handleCreate()}
              />
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <button className="btn btn--primary" style={{ flex: 1 }} onClick={handleCreate}>
                Create & Edit
              </button>
              <button className="btn btn--outline" onClick={() => setShowCreate(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quiz List */}
      {quizzes.length === 0 && !loading ? (
        <div className="empty-state">
          <div className="empty-state__icon">📝</div>
          <h2 className="empty-state__title">No quizzes yet</h2>
          <p className="empty-state__text">Create your first quiz to get started!</p>
          <button className="btn btn--primary btn--large" onClick={() => setShowCreate(true)}>
            ➕ Create Quiz
          </button>
        </div>
      ) : (
        <div className="quiz-grid">
          {quizzes.map(quiz => (
            <div
              key={quiz.id}
              className="card quiz-card"
              onClick={() => navigate(`/quizzes/${quiz.id}/edit`)}
            >
              <div className="quiz-card__header">
                <h3 className="quiz-card__title">{quiz.title}</h3>
                <span className="quiz-card__count">{quiz.totalQuestions || 0} Q</span>
              </div>
              <p className="quiz-card__desc">{quiz.description || 'No description'}</p>
              <div className="quiz-card__actions">
                <button
                  className="btn btn--success"
                  style={{ flex: 1, padding: '10px 16px', fontSize: '0.9rem' }}
                  onClick={(e) => { e.stopPropagation(); handlePlay(quiz.id); }}
                >
                  🎮 Play
                </button>
                <button
                  className="btn btn--outline btn--icon"
                  style={{ padding: '10px', fontSize: '0.9rem' }}
                  onClick={(e) => handleDelete(e, quiz.id)}
                >
                  🗑️
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
