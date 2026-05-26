import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import useQuizStore from '../store/quizStore';

const EMPTY_QUESTION = {
  text: '',
  image: null,
  options: [
    { key: 'A', text: '' },
    { key: 'B', text: '' },
    { key: 'C', text: '' },
    { key: 'D', text: '' },
  ],
  correctAnswer: 'A',
  timeLimit: 20,
  points: 1000,
};

const OPTION_ICONS = { A: '▲', B: '◆', C: '●', D: '■' };

export default function QuizEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentQuiz, fetchQuiz, updateQuiz } = useQuizStore();
  const [questions, setQuestions] = useState([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const saveTimeout = useRef(null);

  useEffect(() => {
    fetchQuiz(id).then(quiz => {
      if (quiz) {
        setTitle(quiz.title);
        setQuestions(quiz.questions?.length ? quiz.questions : [{ ...EMPTY_QUESTION }]);
      }
    });
  }, [id]);

  // Auto-save after 2 seconds of inactivity
  const triggerAutoSave = (updatedQuestions, updatedTitle) => {
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(async () => {
      setSaving(true);
      await updateQuiz(id, {
        title: updatedTitle || title,
        questions: updatedQuestions || questions,
      });
      setSaving(false);
    }, 2000);
  };

  const updateQuestion = (idx, field, value) => {
    const updated = [...questions];
    updated[idx] = { ...updated[idx], [field]: value };
    setQuestions(updated);
    triggerAutoSave(updated);
  };

  const updateOption = (qIdx, optIdx, text) => {
    const updated = [...questions];
    const opts = [...updated[qIdx].options];
    opts[optIdx] = { ...opts[optIdx], text };
    updated[qIdx] = { ...updated[qIdx], options: opts };
    setQuestions(updated);
    triggerAutoSave(updated);
  };

  const setCorrectAnswer = (qIdx, key) => {
    updateQuestion(qIdx, 'correctAnswer', key);
  };

  const addQuestion = () => {
    const updated = [...questions, { ...EMPTY_QUESTION, options: EMPTY_QUESTION.options.map(o => ({ ...o })) }];
    setQuestions(updated);
    setActiveIdx(updated.length - 1);
    triggerAutoSave(updated);
  };

  const removeQuestion = (idx) => {
    if (questions.length <= 1) return;
    const updated = questions.filter((_, i) => i !== idx);
    setQuestions(updated);
    setActiveIdx(Math.min(activeIdx, updated.length - 1));
    triggerAutoSave(updated);
  };

  const handleTitleChange = (val) => {
    setTitle(val);
    triggerAutoSave(questions, val);
  };

  const handleSaveNow = async () => {
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    setSaving(true);
    await updateQuiz(id, { title, questions });
    setSaving(false);
  };

  const activeQ = questions[activeIdx];
  if (!activeQ) return null;

  return (
    <div className="animate-in">
      {/* Header */}
      <div className="page-header">
        <div style={{ flex: 1 }}>
          <input
            style={{
              background: 'transparent', border: 'none', fontFamily: 'var(--cq-font-display)',
              fontSize: '2rem', color: 'var(--cq-white)', outline: 'none', width: '100%',
            }}
            value={title}
            onChange={e => handleTitleChange(e.target.value)}
            placeholder="Quiz Title"
          />
          <p className="page-subtitle">
            {questions.length} question{questions.length !== 1 ? 's' : ''}
            {saving && <span style={{ color: 'var(--cq-yellow)', marginLeft: 12 }}>💾 Saving...</span>}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn--primary" onClick={handleSaveNow}>
            💾 Save
          </button>
          <button className="btn btn--outline" onClick={() => navigate('/quizzes')}>
            ← Back
          </button>
        </div>
      </div>

      <div className="editor-layout">
        {/* Slide sidebar */}
        <div className="editor-sidebar">
          {questions.map((q, i) => (
            <div
              key={i}
              className={`editor-slide ${i === activeIdx ? 'editor-slide--active' : ''}`}
              onClick={() => setActiveIdx(i)}
            >
              <span className="editor-slide__num">{i + 1}</span>
              <span className="editor-slide__text">{q.text || 'Untitled question'}</span>
              {questions.length > 1 && (
                <button
                  onClick={(e) => { e.stopPropagation(); removeQuestion(i); }}
                  style={{
                    background: 'none', border: 'none', color: 'var(--cq-red)',
                    cursor: 'pointer', fontSize: '0.8rem', padding: '4px',
                  }}
                >
                  ✕
                </button>
              )}
            </div>
          ))}
          <button
            className="btn btn--outline"
            style={{ padding: '12px', fontSize: '0.85rem' }}
            onClick={addQuestion}
          >
            ➕ Add Question
          </button>
        </div>

        {/* Main editor */}
        <div className="editor-main">
          {/* Question text */}
          <div className="card" style={{ padding: 24 }}>
            <label className="form-label">Question Text</label>
            <textarea
              className="form-input form-textarea"
              rows={3}
              placeholder="Enter your question..."
              value={activeQ.text}
              onChange={e => updateQuestion(activeIdx, 'text', e.target.value)}
              style={{ fontSize: '1.1rem', fontWeight: 700 }}
            />
          </div>

          {/* Options */}
          <div className="editor-options-grid">
            {activeQ.options.map((opt, oi) => (
              <div key={opt.key} className={`option-editor option-editor--${opt.key}`}>
                <span className="option-editor__icon">{OPTION_ICONS[opt.key]}</span>
                <input
                  className="option-editor__input"
                  placeholder={`Option ${opt.key}`}
                  value={opt.text}
                  onChange={e => updateOption(activeIdx, oi, e.target.value)}
                />
                <button
                  className={`option-editor__correct ${activeQ.correctAnswer === opt.key ? 'option-editor__correct--active' : ''}`}
                  onClick={() => setCorrectAnswer(activeIdx, opt.key)}
                  title={`Set ${opt.key} as correct`}
                >
                  ✓
                </button>
              </div>
            ))}
          </div>

          {/* Settings */}
          <div className="card" style={{ display: 'flex', gap: 24, alignItems: 'center', padding: '16px 24px' }}>
            <div style={{ flex: 1 }}>
              <label className="form-label" style={{ marginBottom: 4 }}>Time Limit</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  className="form-input"
                  type="number"
                  min={5}
                  max={120}
                  value={activeQ.timeLimit}
                  onChange={e => updateQuestion(activeIdx, 'timeLimit', parseInt(e.target.value) || 20)}
                  style={{ width: 80, textAlign: 'center' }}
                />
                <span style={{ color: 'var(--cq-gray)', fontSize: '0.9rem' }}>seconds</span>
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <label className="form-label" style={{ marginBottom: 4 }}>Points</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  className="form-input"
                  type="number"
                  min={100}
                  max={2000}
                  step={100}
                  value={activeQ.points}
                  onChange={e => updateQuestion(activeIdx, 'points', parseInt(e.target.value) || 1000)}
                  style={{ width: 100, textAlign: 'center' }}
                />
                <span style={{ color: 'var(--cq-gray)', fontSize: '0.9rem' }}>pts</span>
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <label className="form-label" style={{ marginBottom: 4 }}>Correct Answer</label>
              <div style={{
                fontWeight: 800, fontSize: '1.4rem', padding: '8px 16px',
                borderRadius: '12px', background: 'var(--cq-green)', display: 'inline-block',
              }}>
                {activeQ.correctAnswer}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
