import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  BookOpen,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { RitualLogo } from '../common/RitualLogo';
import { CreatorMark } from '../common/CreatorMark';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../contexts/ToastContext';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/habits', label: 'My Habits', icon: ListChecks, end: false },
  { to: '/tracker', label: 'Tracker', icon: CalendarRange, end: false },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, end: false },
  { to: '/reflections', label: 'Reflections', icon: BookOpen, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout, updatePreferences } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleToggleTheme = () => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    void updatePreferences({ theme: next }).catch(() => {});
  };

  const handleLogout = async () => {
    await logout();
    toast('Signed out of RITUAL.');
    navigate('/login', { replace: true });
  };

  const initials = (user?.name || 'R')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)]">
      {/* Desktop Collapsible Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 72 : 244 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[var(--border-color)] bg-[var(--bg-secondary)] lg:flex"
      >
        {/* Top Wordmark + Collapse toggle */}
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-color)] px-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center overflow-hidden text-left focus-visible:rounded-md"
            aria-label="Go to Overview"
          >
            <RitualLogo compact={collapsed} size="md" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] transition-colors ${
                    isActive
                      ? 'bg-[var(--bg-card)] font-semibold text-[var(--text-primary)] shadow-[var(--shadow-xs)] border border-[var(--border-color)]'
                      : 'border border-transparent font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  } ${collapsed ? 'justify-center px-2' : ''}`
                }
              >
                <Icon className="h-[17px] w-[17px] shrink-0" strokeWidth={1.85} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar Footer — extra bottom clearance for Shweta's signature mark */}
        <div className="border-t border-[var(--border-color)] px-2.5 pb-16 pt-3">
          {/* User profile preview */}
          <button
            type="button"
            onClick={() => navigate('/settings')}
            title={collapsed ? user?.name : undefined}
            className={`mb-2 flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-[var(--bg-hover)] ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="h-7 w-7 shrink-0 rounded-full border border-[var(--border-color)] object-cover grayscale"
              />
            ) : (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[11px] font-semibold text-[var(--accent-contrast)]">
                {initials}
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                  {user?.name}
                </p>
                <p className="truncate text-[11px] text-[var(--text-muted)]">{user?.email}</p>
              </div>
            )}
          </button>

          <div
            className={`flex items-center gap-1 ${
              collapsed ? 'flex-col' : 'justify-between px-1'
            }`}
          >
            <button
              type="button"
              onClick={handleToggleTheme}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              aria-label="Toggle theme"
              title="Toggle theme"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
              {!collapsed && <span>{resolvedTheme === 'dark' ? 'Light' : 'Dark'}</span>}
            </button>

            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="flex items-center justify-center rounded-lg p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              aria-label="Settings"
              title="Settings"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center rounded-lg p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </motion.aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border-color)] bg-[var(--bg-main)]/95 px-4 backdrop-blur lg:hidden">
          <button type="button" onClick={() => navigate('/')} aria-label="RITUAL Home">
            <RitualLogo size="sm" />
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleTheme}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-[1340px] flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 flex h-16 items-center justify-around border-t border-[var(--border-color)] bg-[var(--bg-card)]/95 px-2 backdrop-blur lg:hidden"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-[10.5px] transition-colors ${
                  isActive
                    ? 'font-semibold text-[var(--text-primary)]'
                    : 'font-medium text-[var(--text-muted)]'
                }`
              }
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
              <span>{item.label === 'My Habits' ? 'Habits' : item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/45"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="fixed bottom-0 right-0 top-0 flex w-72 flex-col border-l border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-md)]"
            >
              <div className="flex items-center justify-between pb-4 border-b border-[var(--border-color)]">
                <RitualLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  aria-label="Close menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="my-4 flex items-center gap-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[12px] font-semibold text-[var(--accent-contrast)]">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-medium">{user?.name}</p>
                  <p className="truncate text-[11.5px] text-[var(--text-secondary)]">
                    {user?.email}
                  </p>
                </div>
              </div>
              <div className="flex-1 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] ${
                          isActive
                            ? 'bg-[var(--bg-secondary)] font-semibold text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="ritual-btn-secondary flex w-full items-center justify-center gap-2 py-2.5 text-[13.5px]"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <CreatorMark offsetForShell />
    </div>
  );
}
