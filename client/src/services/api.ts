import {
  DayActivityResponse,
  Habit,
  HabitRecord,
  HabitRecordStatus,
  HeatmapData,
  MonthlyAnalytics,
  OverallAnalytics,
  OverviewData,
  Reflection,
  ReflectionFields,
  ReflectionPeriodType,
  User,
  UserPreferences,
  WeeklyAnalytics,
} from '../types/ritual';
import { getLocalTodayStr } from '../utils/dates';

const rawApiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim() || '';
const API_BASE = rawApiUrl ? `${rawApiUrl.replace(/\/+$/, '')}/api` : '/api';

const TOKEN_KEY = 'ritual-auth-token';

export function getStoredAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null, rememberMe = true): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    if (token) {
      if (rememberMe) localStorage.setItem(TOKEN_KEY, token);
      else sessionStorage.setItem(TOKEN_KEY, token);
    }
  } catch {
    // ignore storage restrictions
  }
}

function authHeaders(): Record<string, string> {
  const token = getStoredAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/login')) {
      setStoredAuthToken(null);
    }
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const authApi = {
  me: () => request<{ user: User }>('/auth/me'),
  register: async (payload: { name: string; email: string; password: string }) => {
    const res = await request<{ user: User; token?: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.token) setStoredAuthToken(res.token, true);
    return res;
  },
  login: async (payload: { email: string; password: string; rememberMe: boolean }) => {
    const res = await request<{ user: User; token?: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.token) setStoredAuthToken(res.token, payload.rememberMe);
    return res;
  },
  logout: async () => {
    try {
      return await request<{ ok: boolean }>('/auth/logout', { method: 'POST' });
    } finally {
      setStoredAuthToken(null);
    }
  },
  updateProfile: (payload: { name?: string; email?: string; avatarUrl?: string }) =>
    request<{ user: User }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    request<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  forgotPassword: (email: string) =>
    request<{ message: string; devResetToken?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (payload: { token: string; newPassword: string }) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteAccount: async (password: string) => {
    const res = await request<{ ok: boolean }>('/auth/account', {
      method: 'DELETE',
      body: JSON.stringify({ password }),
    });
    setStoredAuthToken(null);
    return res;
  },
};

export interface HabitPayload {
  name: string;
  description?: string;
  category: string;
  icon: string;
  frequencyType: 'daily' | 'weekdays' | 'custom_weekly';
  scheduledDays?: number[];
  daysPerWeek?: number;
  targetType: 'binary' | 'numeric' | 'duration';
  targetValue?: number;
  targetUnit?: string;
  startDate: string;
  reminderTime?: string;
  notes?: string;
}

export const habitsApi = {
  list: (params?: { status?: 'active' | 'archived' | 'all'; category?: string; search?: string }) => {
    const q = new URLSearchParams({ today: getLocalTodayStr() });
    if (params?.status) q.set('status', params.status);
    if (params?.category && params.category !== 'All') q.set('category', params.category);
    if (params?.search) q.set('search', params.search);
    return request<{ habits: Habit[] }>(`/habits?${q.toString()}`);
  },
  get: (id: string) =>
    request<{ habit: Habit; recentRecords: HabitRecord[] }>(
      `/habits/${id}?today=${getLocalTodayStr()}`
    ),
  create: (payload: HabitPayload) =>
    request<{ habit: Habit }>('/habits', {
      method: 'POST',
      body: JSON.stringify({ ...payload, today: getLocalTodayStr() }),
    }),
  update: (id: string, payload: Partial<HabitPayload>) =>
    request<{ habit: Habit }>(`/habits/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ ...payload, today: getLocalTodayStr() }),
    }),
  archive: (id: string) =>
    request<{ habit: Habit }>(`/habits/${id}/archive`, {
      method: 'POST',
      body: JSON.stringify({ today: getLocalTodayStr() }),
    }),
  restore: (id: string) =>
    request<{ habit: Habit }>(`/habits/${id}/restore`, {
      method: 'POST',
      body: JSON.stringify({ today: getLocalTodayStr() }),
    }),
  remove: (id: string) =>
    request<{ ok: boolean; id: string }>(`/habits/${id}`, { method: 'DELETE' }),
};

export const recordsApi = {
  list: (params?: { start?: string; end?: string; habitId?: string }) => {
    const q = new URLSearchParams();
    if (params?.start) q.set('start', params.start);
    if (params?.end) q.set('end', params.end);
    if (params?.habitId) q.set('habitId', params.habitId);
    const qs = q.toString();
    return request<{ records: HabitRecord[] }>(`/records${qs ? `?${qs}` : ''}`);
  },
  getDay: (date: string) =>
    request<DayActivityResponse>(`/records/day/${date}?today=${getLocalTodayStr()}`),
  upsert: (payload: {
    habitId: string;
    date: string;
    status?: HabitRecordStatus;
    progress?: number;
    note?: string;
  }) =>
    request<{ record: HabitRecord }>('/records', {
      method: 'PUT',
      body: JSON.stringify({ ...payload, today: getLocalTodayStr() }),
    }),
  reset: (habitId: string, date: string) =>
    request<{ ok: boolean }>(`/records/${habitId}/${date}`, { method: 'DELETE' }),
};

export const analyticsApi = {
  overview: () =>
    request<OverviewData>(`/analytics/overview?today=${getLocalTodayStr()}`),
  heatmap: (year: number) =>
    request<HeatmapData>(`/analytics/heatmap?year=${year}&today=${getLocalTodayStr()}`),
  weekly: (date?: string) => {
    const q = new URLSearchParams({ today: getLocalTodayStr() });
    if (date) q.set('date', date);
    return request<WeeklyAnalytics>(`/analytics/weekly?${q.toString()}`);
  },
  monthly: (year: number, month: number) =>
    request<MonthlyAnalytics>(
      `/analytics/monthly?year=${year}&month=${month}&today=${getLocalTodayStr()}`
    ),
  overall: () =>
    request<OverallAnalytics>(`/analytics/overall?today=${getLocalTodayStr()}`),
};

export const reflectionsApi = {
  list: (periodType?: ReflectionPeriodType) => {
    const qs = periodType ? `?periodType=${periodType}` : '';
    return request<{ reflections: Reflection[] }>(`/reflections${qs}`);
  },
  get: (periodType: ReflectionPeriodType, periodKey: string) =>
    request<{ reflection: Reflection | null }>(`/reflections/${periodType}/${periodKey}`),
  save: (
    periodType: ReflectionPeriodType,
    periodKey: string,
    payload: { fields: ReflectionFields; rating?: number | null }
  ) =>
    request<{ reflection: Reflection }>(`/reflections/${periodType}/${periodKey}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    request<{ ok: boolean; id: string }>(`/reflections/${id}`, { method: 'DELETE' }),
};

export const preferencesApi = {
  get: () => request<{ preferences: UserPreferences }>('/preferences'),
  update: (payload: Partial<UserPreferences>) =>
    request<{ preferences: UserPreferences }>('/preferences', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  downloadExport: async (format: 'json' | 'csv') => {
    const res = await fetch(`${API_BASE}/preferences/export?format=${format}`, {
      credentials: 'include',
      headers: authHeaders(),
    });
    if (!res.ok) {
      throw new Error('Could not export your data right now.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = format === 'csv' ? 'ritual-records.csv' : 'ritual-export.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
