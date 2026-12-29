import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, preferencesApi } from '../services/api';
import { User, UserPreferences } from '../types/ritual';
import { useTheme } from './ThemeContext';

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'light',
  firstDayOfWeek: 1,
  dateFormat: 'MMM d, yyyy',
  timeFormat: '12h',
  defaultTrackerView: 'matrix',
  notifications: {
    enabled: true,
    dailyDigestTime: '08:00',
    streakReminders: true,
    weeklyReflectionReminder: true,
  },
  customCategories: [],
};

interface AuthContextValue {
  user: User | null;
  preferences: UserPreferences;
  loading: boolean;
  dataVersion: number;
  bumpDataVersion: () => void;
  login: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setThemePreference } = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [dataVersion, setDataVersion] = useState(0);

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const loadPreferences = useCallback(async () => {
    try {
      const res = await preferencesApi.get();
      setPreferences(res.preferences);
      setThemePreference(res.preferences.theme);
    } catch {
      // keep defaults
    }
  }, [setThemePreference]);

  const refreshSession = useCallback(async () => {
    try {
      const res = await authApi.me();
      setUser(res.user);
      await loadPreferences();
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [loadPreferences]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = async (email: string, password: string, rememberMe: boolean) => {
    const res = await authApi.login({ email, password, rememberMe });
    setUser(res.user);
    await loadPreferences();
    bumpDataVersion();
  };

  const register = async (name: string, email: string, password: string) => {
    const res = await authApi.register({ name, email, password });
    setUser(res.user);
    await loadPreferences();
    bumpDataVersion();
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setPreferences(DEFAULT_PREFERENCES);
    }
  };

  const updatePreferences = async (patch: Partial<UserPreferences>) => {
    const res = await preferencesApi.update(patch);
    setPreferences(res.preferences);
    if (patch.theme) {
      setThemePreference(res.preferences.theme);
    }
    if (patch.firstDayOfWeek !== undefined) {
      bumpDataVersion();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        preferences,
        loading,
        dataVersion,
        bumpDataVersion,
        login,
        register,
        logout,
        setUser,
        updatePreferences,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
