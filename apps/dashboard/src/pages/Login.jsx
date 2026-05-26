import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';

export default function Login() {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const { login, register, devLogin, error, clearError, loading } = useAuthStore();
  const navigate = useNavigate();
  const user = useAuthStore(s => s.user);

  // Redirect if already logged in
  useEffect(() => {
    if (user) navigate('/quizzes');
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearError();
    if (mode === 'login') {
      await login(email, password);
    } else {
      await register(email, password, name);
    }
  };

  const handleDevLogin = () => {
    devLogin();
    navigate('/quizzes');
  };

  return (
    <div className="login-screen">
      <div className="login-card animate-in">
        <h1 className="login-card__title">CubeQuest</h1>
        <p className="login-card__subtitle">
          {mode === 'login' ? 'Welcome back, teacher!' : 'Create your account'}
        </p>

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="form-group">
              <label className="form-label">Display Name</label>
              <input
                className="form-input"
                type="text"
                placeholder="Prof. Smith"
                value={name}
                onChange={e => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              className="form-input"
              type="email"
              placeholder="teacher@school.edu"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              className="form-input"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>

          {error && (
            <div style={{
              background: 'rgba(226,27,60,0.15)',
              border: '1px solid rgba(226,27,60,0.3)',
              borderRadius: '12px',
              padding: '12px 16px',
              marginBottom: '20px',
              fontSize: '0.9rem',
              color: '#ff6b6b',
            }}>
              {error}
            </div>
          )}

          <button className="btn btn--primary btn--full btn--large" type="submit" disabled={loading}>
            {loading ? '...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '20px' }}>
          <button
            className="btn btn--outline btn--full"
            onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); clearError(); }}
          >
            {mode === 'login' ? "Don't have an account? Sign Up" : 'Already have an account? Sign In'}
          </button>
        </div>

        <div style={{ textAlign: 'center', marginTop: '16px' }}>
          <button
            className="btn btn--gold btn--full"
            onClick={handleDevLogin}
            style={{ fontSize: '0.9rem', padding: '12px' }}
          >
            ⚡ Dev Mode (Skip Login)
          </button>
        </div>
      </div>
    </div>
  );
}
