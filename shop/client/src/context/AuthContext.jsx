import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getToken, setToken } from '../lib/api.js';
import { useToast } from './ToastContext.jsx';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken()); // true while we check a saved token

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    api('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onExpired = () => {
      logout();
      // The tracking iframes load this app too: the page around them shows the message, the frame stays quiet.
      if (window.parent === window) toast.info('Your session expired. Please log in again.');
    };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [logout, toast]);

  const authenticate = async (path, body) => {
    const d = await api(path, { method: 'POST', body });
    setToken(d.token);
    setUser(d.user);
    return d.user;
  };

  // After a profile change the server sends the updated user and a fresh token: replace both.
  const applyAuth = useCallback(({ user: nextUser, token }) => {
    if (token) setToken(token);
    if (nextUser) setUser(nextUser);
  }, []);

  const value = {
    user,
    loading,
    isAdmin: user?.role === 'admin',
    login: (email, password) => authenticate('/auth/login', { email, password }),
    register: (name, email, password) => authenticate('/auth/register', { name, email, password }),
    logout,
    applyAuth,
    updateUser: applyAuth,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
