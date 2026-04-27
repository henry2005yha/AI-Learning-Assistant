import { Routes, Route, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import axios from 'axios';
import Login from './Login';
import MainLayout from './components/layout/MainLayout';
import Dashboard from './components/views/Dashboard';
import UploadPortal from './components/views/UploadPortal';
import LectureViewer from './components/views/LectureViewer';
import QuizEngine from './components/views/QuizEngine';
import WeakTopicsPage from './components/views/WeakTopicsPage';

/**
 * Protected route wrapper that:
 * 1. Checks localStorage for a cached user (fast path)
 * 2. If missing, calls GET /auth/me to silently restore the session from
 *    the httponly cookie (survives tab/browser closes for 7 days)
 * 3. Shows a spinner during the async check to avoid flashing /login
 */
const ProtectedRoute = () => {
  const [checking, setChecking] = useState(true);
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    const cached = localStorage.getItem('user');
    if (cached) {
      // Fast path: user data already in localStorage
      setAuthed(true);
      setChecking(false);
      return;
    }

    // Slow path: try to restore session from httponly cookie
    axios
      .get('http://localhost:8000/auth/me', { withCredentials: true })
      .then((res) => {
        localStorage.setItem('user', JSON.stringify(res.data.user));
        setAuthed(true);
      })
      .catch(() => {
        // No valid cookie — user must log in
        setAuthed(false);
      })
      .finally(() => setChecking(false));
  }, []);

  if (checking) {
    // Full-screen spinner while we validate the cookie
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#f8f7ff',
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            border: '3px solid #ede9fe',
            borderTopColor: '#7c3aed',
            animation: 'spin 0.7s linear infinite',
          }}
        />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (!authed) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
};

function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />

      {/* Protected Routes wrapped in Main Layout */}
      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/dashboard/upload" element={<UploadPortal />} />
          <Route path="/dashboard/lectures" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard/lectures/:id" element={<LectureViewer />} />
          <Route path="/dashboard/quiz/:id" element={<QuizEngine />} />
          <Route path="/dashboard/weak-topics" element={<WeakTopicsPage />} />
        </Route>
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default App;
