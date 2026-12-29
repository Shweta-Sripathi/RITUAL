import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { FullScreenLoader, Skeleton } from './components/common/LoadingStates';
import { CinematicIntro } from './components/common/CinematicIntro';
import { AppShell } from './components/layout/AppShell';
import {
  ForgotPasswordPage,
  LoginPage,
  ResetPasswordPage,
  SignupPage,
} from './pages/auth/AuthPages';
import { OverviewPage } from './pages/OverviewPage';
import { MyHabitsPage } from './pages/MyHabitsPage';

const TrackerPage = lazy(() =>
  import('./pages/TrackerPage').then((m) => ({ default: m.TrackerPage }))
);
const AnalyticsPage = lazy(() =>
  import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const ReflectionsPage = lazy(() =>
  import('./pages/ReflectionsPage').then((m) => ({ default: m.ReflectionsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function PageFallback() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-14 w-1/2" />
      <Skeleton className="h-44 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function ProtectedShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <AppShell>
      <Suspense fallback={<PageFallback />}>{children}</Suspense>
    </AppShell>
  );
}

function PublicOnly({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function AppRoutesWithIntro() {
  const { loading } = useAuth();

  return (
    <>
      <CinematicIntro ready={!loading} />
      <Routes>
        {/* Public auth routes */}
        <Route
          path="/login"
          element={
            <PublicOnly>
              <LoginPage />
            </PublicOnly>
          }
        />
        <Route
          path="/signup"
          element={
            <PublicOnly>
              <SignupPage />
            </PublicOnly>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <PublicOnly>
              <ForgotPasswordPage />
            </PublicOnly>
          }
        />
        <Route
          path="/reset-password"
          element={
            <PublicOnly>
              <ResetPasswordPage />
            </PublicOnly>
          }
        />

        {/* Authenticated workspace routes */}
        <Route
          path="/"
          element={
            <ProtectedShell>
              <OverviewPage />
            </ProtectedShell>
          }
        />
        <Route
          path="/habits"
          element={
            <ProtectedShell>
              <MyHabitsPage />
            </ProtectedShell>
          }
        />
        <Route
          path="/tracker"
          element={
            <ProtectedShell>
              <TrackerPage />
            </ProtectedShell>
          }
        />
        <Route
          path="/analytics"
          element={
            <ProtectedShell>
              <AnalyticsPage />
            </ProtectedShell>
          }
        />
        <Route
          path="/reflections"
          element={
            <ProtectedShell>
              <ReflectionsPage />
            </ProtectedShell>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedShell>
              <SettingsPage />
            </ProtectedShell>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <AppRoutesWithIntro />
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}

export default App;
