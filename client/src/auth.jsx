import { createContext, useContext, useState } from 'react';
import { api } from './api';

const AuthContext = createContext(null);

function loadUser() {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser);

  async function login(email, password) {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } });
    try {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
    } catch {
      /* storage unavailable: user stays logged in until refresh */
    }
    setUser(data.user);
  }

  async function register(name, email, password) {
    await api('/auth/register', { method: 'POST', body: { name, email, password } });
    await login(email, password);
  }

  function logout() {
    try {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    } catch {
      /* ignore */
    }
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
