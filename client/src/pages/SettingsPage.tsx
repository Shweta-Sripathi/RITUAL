import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Download,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import { authApi, preferencesApi } from '../services/api';
import {
  DateFormatPreference,
  DefaultTrackerView,
  ThemePreference,
  TimeFormatPreference,
} from '../types/ritual';
import { Modal } from '../components/common/Modal';

export function SettingsPage() {
  const { user, preferences, setUser, updatePreferences, logout } = useAuth();
  const { themePreference, setThemePreference } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();

  // Profile state
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Delete account modal
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'json' | 'csv' | null>(null);

  const handleExport = async (format: 'json' | 'csv') => {
    setExportingFormat(format);
    try {
      await preferencesApi.downloadExport(format);
      toast(`Exported ${format.toUpperCase()} backup.`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to export data.', 'error');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.2 * 1024 * 1024) {
      toast('Please choose an image smaller than 1.2 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authApi.updateProfile({ name, email, avatarUrl });
      setUser(res.user);
      toast('Profile updated.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast('New password must be at least 8 characters.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      toast('Password updated.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to update password.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleThemeSelect = async (next: ThemePreference) => {
    setThemePreference(next);
    try {
      await updatePreferences({ theme: next });
      toast(`Theme set to ${next}.`, 'success');
    } catch {
      // local theme still applied
    }
  };

  const handlePrefChange = async (patch: Parameters<typeof updatePreferences>[0]) => {
    try {
      await updatePreferences(patch);
      toast('Preferences saved.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save preference.', 'error');
    }
  };

  const handleLogout = async () => {
    await logout();
    toast('Signed out of RITUAL.');
    navigate('/login', { replace: true });
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeletingAccount(true);
    try {
      await authApi.deleteAccount(deletePassword);
      setUser(null);
      toast('Account deleted permanently.');
      navigate('/login', { replace: true });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete account.', 'error');
    } finally {
      setDeletingAccount(false);
    }
  };

  const initials = (name || 'R')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="ritual-label">Account &amp; Workspace</p>
        <h1 className="mt-1 font-display text-[28px] font-semibold tracking-[-0.025em]">
          Settings
        </h1>
        <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
          Manage your profile, theme, calendar preferences, and personal data.
        </p>
      </div>

      {/* 1. PROFILE */}
      <section className="ritual-card p-6">
        <p className="ritual-label">Profile</p>
        <h2 className="mt-0.5 font-display text-[17px] font-semibold">Personal details</h2>

        <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={name}
                className="h-14 w-14 rounded-full border border-[var(--border-color)] object-cover grayscale"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent-primary)] font-display text-[17px] font-semibold text-[var(--accent-contrast)]">
                {initials}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <label className="ritual-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-[12.5px]">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  className="ritual-btn-secondary px-3 py-1.5 text-[12.5px] text-[var(--text-secondary)]"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="settings-name" className="ritual-label mb-1.5 block">
                Name
              </label>
              <input
                id="settings-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="ritual-input w-full px-3.5 py-2 text-[14px]"
              />
            </div>
            <div>
              <label htmlFor="settings-email" className="ritual-label mb-1.5 block">
                Email
              </label>
              <input
                id="settings-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="ritual-input w-full px-3.5 py-2 text-[14px]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="ritual-btn-primary inline-flex items-center gap-2 px-4 py-2 text-[13px]"
            >
              {savingProfile && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Save profile</span>
            </button>
          </div>
        </form>

        {/* Password update */}
        <form
          onSubmit={handleChangePassword}
          className="mt-6 space-y-4 border-t border-[var(--border-color)] pt-5"
        >
          <p className="font-display text-[14px] font-semibold">Change password</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cur-pw" className="ritual-label mb-1.5 block">
                Current password
              </label>
              <input
                id="cur-pw"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="ritual-input w-full px-3.5 py-2 text-[14px]"
              />
            </div>
            <div>
              <label htmlFor="new-pw" className="ritual-label mb-1.5 block">
                New password
              </label>
              <input
                id="new-pw"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 8 characters"
                className="ritual-input w-full px-3.5 py-2 text-[14px]"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingPassword}
              className="ritual-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-[13px]"
            >
              {savingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Update password</span>
            </button>
          </div>
        </form>
      </section>

      {/* 2. APPEARANCE */}
      <section className="ritual-card p-6">
        <p className="ritual-label">Appearance</p>
        <h2 className="mt-0.5 font-display text-[17px] font-semibold">Theme</h2>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          Monochromatic light or dark surfaces, synced across sessions.
        </p>

        <div className="mt-4 grid grid-cols-3 gap-3">
          {(
            [
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'dark', label: 'Dark', icon: Moon },
              { id: 'system', label: 'System', icon: Monitor },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const active = themePreference === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleThemeSelect(opt.id)}
                className={`flex flex-col items-center gap-2 rounded-xl border p-4 text-[13px] font-medium transition-colors ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'border-[var(--border-color)] bg-[var(--bg-main)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={1.8} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. PREFERENCES */}
      <section className="ritual-card p-6">
        <p className="ritual-label">Preferences</p>
        <h2 className="mt-0.5 font-display text-[17px] font-semibold">
          Calendar &amp; Tracker defaults
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pref-fdow" className="ritual-label mb-1.5 block">
              First day of the week
            </label>
            <select
              id="pref-fdow"
              value={preferences.firstDayOfWeek}
              onChange={(e) =>
                handlePrefChange({ firstDayOfWeek: Number(e.target.value) as 0 | 1 })
              }
              className="ritual-input w-full px-3 py-2 text-[13.5px]"
            >
              <option value={1}>Monday</option>
              <option value={0}>Sunday</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-date" className="ritual-label mb-1.5 block">
              Date format
            </label>
            <select
              id="pref-date"
              value={preferences.dateFormat}
              onChange={(e) =>
                handlePrefChange({ dateFormat: e.target.value as DateFormatPreference })
              }
              className="ritual-input w-full px-3 py-2 text-[13.5px]"
            >
              <option value="MMM d, yyyy">Dec 28, 2026</option>
              <option value="dd/MM/yyyy">28/12/2026</option>
              <option value="MM/dd/yyyy">12/28/2026</option>
              <option value="yyyy-MM-dd">2026-12-28</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-time" className="ritual-label mb-1.5 block">
              Time format
            </label>
            <select
              id="pref-time"
              value={preferences.timeFormat}
              onChange={(e) =>
                handlePrefChange({ timeFormat: e.target.value as TimeFormatPreference })
              }
              className="ritual-input w-full px-3 py-2 text-[13.5px]"
            >
              <option value="12h">12-hour (8:00 AM)</option>
              <option value="24h">24-hour (08:00)</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-tracker" className="ritual-label mb-1.5 block">
              Default tracker view
            </label>
            <select
              id="pref-tracker"
              value={preferences.defaultTrackerView}
              onChange={(e) =>
                handlePrefChange({
                  defaultTrackerView: e.target.value as DefaultTrackerView,
                })
              }
              className="ritual-input w-full px-3 py-2 text-[13.5px]"
            >
              <option value="matrix">Monthly Matrix</option>
              <option value="heatmap">Yearly Heatmap</option>
              <option value="weekly">Weekly Tracker</option>
            </select>
          </div>
        </div>
      </section>

      {/* 4. NOTIFICATIONS */}
      <section className="ritual-card p-6">
        <p className="ritual-label">Notifications</p>
        <h2 className="mt-0.5 font-display text-[17px] font-semibold">Reminder settings</h2>

        <div className="mt-4 divide-y divide-[var(--border-color)]">
          <label className="flex cursor-pointer items-center justify-between py-3">
            <div>
              <p className="text-[13.5px] font-medium">Enable habit reminders</p>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Store preferred reminder cadence for your daily rituals.
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.notifications.enabled}
              onChange={(e) =>
                handlePrefChange({
                  notifications: {
                    ...preferences.notifications,
                    enabled: e.target.checked,
                  },
                })
              }
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
          </label>

          <div className="flex items-center justify-between py-3">
            <div>
              <p className="text-[13.5px] font-medium">Daily summary time</p>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Preferred time for reviewing today&apos;s scheduled habits.
              </p>
            </div>
            <input
              type="time"
              value={preferences.notifications.dailyDigestTime}
              onChange={(e) =>
                handlePrefChange({
                  notifications: {
                    ...preferences.notifications,
                    dailyDigestTime: e.target.value,
                  },
                })
              }
              className="ritual-input px-2.5 py-1.5 text-[13px]"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between py-3">
            <div>
              <p className="text-[13.5px] font-medium">Streak protection reminders</p>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Highlight active streaks with pending habits before day end.
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.notifications.streakReminders}
              onChange={(e) =>
                handlePrefChange({
                  notifications: {
                    ...preferences.notifications,
                    streakReminders: e.target.checked,
                  },
                })
              }
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between py-3">
            <div>
              <p className="text-[13.5px] font-medium">Weekly reflection prompt</p>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Encourage a calm end-of-week consistency review.
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.notifications.weeklyReflectionReminder}
              onChange={(e) =>
                handlePrefChange({
                  notifications: {
                    ...preferences.notifications,
                    weeklyReflectionReminder: e.target.checked,
                  },
                })
              }
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
          </label>
        </div>
      </section>

      {/* 5. DATA MANAGEMENT */}
      <section className="ritual-card p-6">
        <p className="ritual-label">Data Management</p>
        <h2 className="mt-0.5 font-display text-[17px] font-semibold">Export &amp; account</h2>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={exportingFormat !== null}
            onClick={() => handleExport('json')}
            className="ritual-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-[13px]"
          >
            {exportingFormat === 'json' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>Export full backup (JSON)</span>
          </button>
          <button
            type="button"
            disabled={exportingFormat !== null}
            onClick={() => handleExport('csv')}
            className="ritual-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-[13px]"
          >
            {exportingFormat === 'csv' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>Export habit logs (CSV)</span>
          </button>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-color)] pt-5">
          <button
            type="button"
            onClick={handleLogout}
            className="ritual-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-[13px]"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>

          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="ritual-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Trash2 className="h-4 w-4" />
            <span>Delete account</span>
          </button>
        </div>
      </section>

      <Modal
        open={deleteOpen}
        onClose={() => {
          setDeleteOpen(false);
          setDeletePassword('');
        }}
        title="Delete your RITUAL account?"
        subtitle="This permanently deletes your account, habits, historical logs, and reflections."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleDeleteAccount} className="space-y-4">
          <div>
            <label htmlFor="del-acct-pw" className="ritual-label mb-1.5 block">
              Confirm your password
            </label>
            <input
              id="del-acct-pw"
              type="password"
              required
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder="Enter password to confirm"
              className="ritual-input w-full px-3.5 py-2 text-[14px]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteOpen(false)}
              className="ritual-btn-secondary px-4 py-2 text-[13px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={deletingAccount}
              className="ritual-btn-primary inline-flex items-center gap-2 px-4 py-2 text-[13px]"
            >
              {deletingAccount && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Delete permanently</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
