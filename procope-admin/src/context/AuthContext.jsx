import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiGet, apiPost, getStoredUser, getToken, isMockMode, setMockMode, setSession } from '../api/index.js';
import { isAtLeast } from '../utils.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [ready, setReady] = useState(false);
  const [mock, setMock] = useState(() => isMockMode());

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      if (!getToken() && !isMockMode()) {
        if (!cancelled) setReady(true);
        return;
      }
      try {
        const data = await apiGet('/api/admin/me');
        if (!cancelled && data?.user) {
          setUser(data.user);
          setSession(getToken() || 'session', data.user);
        }
      } catch {
        if (!cancelled) {
          setUser(null);
          setSession('', null);
        }
      } finally {
        if (!cancelled) {
          setMock(isMockMode());
          setReady(true);
        }
      }
    }
    boot();
    return () => { cancelled = true; };
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await apiPost('/api/admin/login', { email, password });
    const nextUser = data.user;
    setSession(data.token || 'session', nextUser);
    setUser(nextUser);
    setMock(isMockMode());
    return nextUser;
  }, []);

  const enterPreview = useCallback(async () => {
    setMockMode(true);
    const data = await apiPost('/api/admin/login', { email: 'admin@procope.test', password: 'preview' });
    setSession(data.token || 'mock-token', data.user);
    setUser(data.user);
    setMock(true);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiPost('/api/admin/logout', {});
    } catch {
      /* ignore */
    }
    setSession('', null);
    setUser(null);
    setMockMode(false);
    setMock(false);
  }, []);

  const value = useMemo(() => ({
    user,
    ready,
    mock,
    login,
    logout,
    enterPreview,
    can: (minimum) => isAtLeast(user?.role, minimum),
  }), [user, ready, mock, login, logout, enterPreview]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
