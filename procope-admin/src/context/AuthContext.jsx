import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiGet, apiPost, getStoredUser, getToken, setSession } from '../api/index.js';
import { isAtLeast } from '../utils.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      if (!getToken()) {
        if (!cancelled) {
          setUser(null);
          setSession('', null);
          setReady(true);
        }
        return;
      }
      try {
        const data = await apiGet('/api/admin/auth/me');
        if (!cancelled && data?.user) {
          setUser(data.user);
          setSession(getToken(), data.user);
        }
      } catch {
        if (!cancelled) {
          setUser(null);
          setSession('', null);
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    }
    boot();
    return () => { cancelled = true; };
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await apiPost('/api/admin/auth/login', { email, password });
    const nextUser = data.user;
    setSession(data.token, nextUser);
    setUser(nextUser);
    return nextUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiPost('/api/admin/auth/logout', {});
    } catch {
      /* ignore */
    }
    setSession('', null);
    setUser(null);
  }, []);

  const value = useMemo(() => ({
    user,
    ready,
    login,
    logout,
    can: (minimum) => isAtLeast(user?.role, minimum),
  }), [user, ready, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
