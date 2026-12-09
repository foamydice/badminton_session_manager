import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import AuthPage from './pages/AuthPage';
import SessionsPage from './pages/SessionsPage';
import SessionDetail from './pages/SessionDetail';

function RequireLogin({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          🏸 Badminton Sessions
        </Link>
        {user && (
          <div className="topbar-right">
            <span>{user.name}</span>
            <button className="link-button" onClick={logout}>
              Log out
            </button>
          </div>
        )}
      </header>
      <main className="container">
        <Routes>
          <Route path="/login" element={user ? <Navigate to="/" replace /> : <AuthPage />} />
          <Route
            path="/"
            element={
              <RequireLogin>
                <SessionsPage />
              </RequireLogin>
            }
          />
          <Route
            path="/sessions/:id"
            element={
              <RequireLogin>
                <SessionDetail />
              </RequireLogin>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
