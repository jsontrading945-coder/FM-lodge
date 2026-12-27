import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api';

const AuthContext = createContext(null);

// A blocked/unavailable localStorage (some mobile privacy settings) must
// degrade to "not logged in" instead of crashing the whole app.
function safeStorage() {
  try {
    const k = '__fm_storage_test__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storage = safeStorage();
    if (storage) {
      try {
        const stored = storage.getItem('fm_staff_account');
        const token = storage.getItem('fm_staff_token');
        if (stored && token && JSON.parse(stored).role === 'controller') setAccount(JSON.parse(stored));
      } catch {
        try {
          storage.removeItem('fm_staff_account');
          storage.removeItem('fm_staff_token');
        } catch {
          /* storage unusable - continue logged out */
        }
      }
    }
    setLoading(false);
  }, []);

  const updateSession = (token, nextAccount) => {
    const storage = safeStorage();
    if (storage) {
      storage.setItem('fm_staff_token', token);
      storage.setItem('fm_staff_account', JSON.stringify(nextAccount));
    }
    setAccount(nextAccount);
  };

  const login = async (username, password) => {
    const result = await api.login(username, password);
    if (result.account.role !== 'controller') throw new Error('Please sign in with the controller account');
    updateSession(result.token, result.account);
    return result.account;
  };

  const logout = () => {
    const storage = safeStorage();
    if (storage) {
      storage.removeItem('fm_staff_token');
      storage.removeItem('fm_staff_account');
    }
    setAccount(null);
  };

  return (
    <AuthContext.Provider value={{ account, loading, login, logout, updateSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
