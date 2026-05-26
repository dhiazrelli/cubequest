import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation, Link } from 'react-router-dom';
import useAuthStore from './store/authStore';
import Login from './pages/Login';
import QuizList from './pages/QuizList';
import QuizEditor from './pages/QuizEditor';
import SessionLobby from './pages/SessionLobby';
import SessionLive from './pages/SessionLive';

function Sidebar() {
  const user = useAuthStore(s => s.user);
  const logout = useAuthStore(s => s.logout);
  const location = useLocation();

  const links = [
    { path: '/quizzes', icon: '📝', label: 'My Quizzes' },
  ];

  return (
    <aside className="sidebar">
      <h1 className="sidebar__logo">CubeQuest</h1>

      <nav className="sidebar__nav">
        {links.map(l => (
          <Link
            key={l.path}
            to={l.path}
            className={`sidebar__link ${location.pathname.startsWith(l.path) ? 'sidebar__link--active' : ''}`}
          >
            <span className="sidebar__link-icon">{l.icon}</span>
            {l.label}
          </Link>
        ))}
      </nav>

      <div className="sidebar__footer">
        <div className="sidebar__user">
          <span>👤</span>
          <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {user?.name || user?.email}
          </span>
        </div>
        <button className="sidebar__link" onClick={logout} style={{ color: 'var(--cq-red)' }}>
          <span className="sidebar__link-icon">🚪</span>
          Logout
        </button>
      </div>
    </aside>
  );
}

function AuthLayout({ children }) {
  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        {children}
      </main>
    </div>
  );
}

function ProtectedRoute({ children }) {
  const user = useAuthStore(s => s.user);
  const loading = useAuthStore(s => s.loading);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <p style={{ fontSize: '1.2rem', opacity: 0.6 }}>Loading...</p>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" />;

  return <AuthLayout>{children}</AuthLayout>;
}

export default function App() {
  const init = useAuthStore(s => s.init);

  useEffect(() => {
    init();
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/quizzes" element={<ProtectedRoute><QuizList /></ProtectedRoute>} />
        <Route path="/quizzes/:id/edit" element={<ProtectedRoute><QuizEditor /></ProtectedRoute>} />
        <Route path="/sessions/:pin/lobby" element={<ProtectedRoute><SessionLobby /></ProtectedRoute>} />
        <Route path="/sessions/:pin/live" element={<ProtectedRoute><SessionLive /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/quizzes" />} />
      </Routes>
    </BrowserRouter>
  );
}
