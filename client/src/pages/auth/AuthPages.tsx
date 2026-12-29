import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Check, Copy, Eye, EyeOff, Loader2, Moon, Sun } from 'lucide-react';
import { RitualLogo } from '../../components/common/RitualLogo';
import { CreatorMark } from '../../components/common/CreatorMark';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../contexts/ToastContext';
import { authApi } from '../../services/api';

function AuthSplitLayout({ children }: { children: React.ReactNode }) {
  const { resolvedTheme, toggleTheme } = useTheme();

  // Deterministic, minimal monochromatic contribution pattern for brand visual
  const gridCells = useMemo(() => {
    const pattern: number[] = [];
    for (let col = 0; col < 18; col++) {
      for (let row = 0; row < 7; row++) {
        const seed = (col * 17 + row * 31 + (col % 3) * 7) % 11;
        const level =
          seed === 0 || seed === 1
            ? 0
            : seed <= 3
            ? 1
            : seed <= 5
            ? 2
            : seed <= 8
            ? 3
            : 4;
        pattern.push(level);
      }
    }
    return pattern;
  }, []);

  return (
    <div className="relative flex min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)]">
      {/* Theme switcher */}
      <button
        type="button"
        onClick={toggleTheme}
        className="fixed right-5 top-5 z-20 flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        aria-label="Toggle theme"
      >
        {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:w-[48%] lg:flex-col lg:justify-between border-r border-[var(--border-color)] bg-[var(--bg-secondary)] p-12">
        <RitualLogo size="lg" showTagline />

        <div className="my-auto max-w-md py-12">
          <p className="ritual-label mb-3">Consistency Architecture</p>
          <h1 className="font-display text-[32px] font-semibold leading-[1.18] tracking-[-0.025em] text-[var(--text-primary)]">
            Small actions, repeated daily, shape who you become.
          </h1>
          <p className="mt-4 text-[14.5px] leading-relaxed text-[var(--text-secondary)]">
            Track your daily rituals, visualize an entire year of effort in a single frame, and
            uncover the quiet patterns behind your consistency.
          </p>

          {/* Minimal contribution-grid brand visual */}
          <div className="mt-10 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-xs)]">
            <div className="mb-3 flex items-center justify-between">
              <span className="ritual-label">Annual Practice</span>
              <span className="text-[11px] text-[var(--text-muted)]">18-week rhythm</span>
            </div>
            <div className="grid grid-flow-col grid-rows-7 gap-[5px]">
              {gridCells.map((lvl, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: (idx % 18) * 0.015, duration: 0.25 }}
                  className="aspect-square w-full rounded-[3px]"
                  style={{ backgroundColor: `var(--heat-${lvl})` }}
                />
              ))}
            </div>
            <div className="mt-3.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>Quiet discipline</span>
              <div className="flex items-center gap-1">
                <span>Less</span>
                {[0, 1, 2, 3, 4].map((l) => (
                  <span
                    key={l}
                    className="h-2.5 w-2.5 rounded-[2px]"
                    style={{ backgroundColor: `var(--heat-${l})` }}
                  />
                ))}
                <span>More</span>
              </div>
            </div>
          </div>
        </div>

        <p className="text-[12px] text-[var(--text-muted)]">
          RITUAL &middot; Personal Consistency &amp; Habit Analytics
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 sm:px-10">
        <div className="mb-8 lg:hidden">
          <RitualLogo size="lg" showTagline />
        </div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="w-full max-w-[390px]"
        >
          {children}
        </motion.div>
      </div>

      <CreatorMark />
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password, rememberMe);
      toast('Welcome back to RITUAL.', 'success');
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout>
      <div className="mb-7">
        <h2 className="font-display text-[24px] font-semibold tracking-[-0.02em]">Sign in</h2>
        <p className="mt-1.5 text-[13.5px] text-[var(--text-secondary)]">
          Continue your daily practice and review your progress.
        </p>
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-[13px] text-[var(--text-primary)]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="ritual-label mb-1.5 block">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@domain.com"
            className="ritual-input w-full px-3.5 py-2.5 text-[14px]"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="login-password" className="ritual-label">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-[12px] text-[var(--text-secondary)] underline-offset-4 hover:text-[var(--text-primary)] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="ritual-input w-full py-2.5 pl-3.5 pr-10 text-[14px]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 pt-0.5 text-[13px] text-[var(--text-secondary)]">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent-primary)]"
          />
          <span>Remember me for 30 days</span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="ritual-btn-primary mt-2 flex w-full items-center justify-center gap-2 py-2.5 text-[14px]"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              <span>Sign in</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="mt-7 text-center text-[13px] text-[var(--text-secondary)]">
        New to RITUAL?{' '}
        <Link
          to="/signup"
          className="font-medium text-[var(--text-primary)] underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthSplitLayout>
  );
}

export function SignupPage() {
  const { register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await register(name, email, password);
      toast('Account created. Welcome to RITUAL.', 'success');
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout>
      <div className="mb-7">
        <h2 className="font-display text-[24px] font-semibold tracking-[-0.02em]">
          Create account
        </h2>
        <p className="mt-1.5 text-[13.5px] text-[var(--text-secondary)]">
          Start building deliberate habits with private, persistent analytics.
        </p>
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-[13px] text-[var(--text-primary)]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="signup-name" className="ritual-label mb-1.5 block">
            Full name
          </label>
          <input
            id="signup-name"
            type="text"
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="ritual-input w-full px-3.5 py-2.5 text-[14px]"
          />
        </div>

        <div>
          <label htmlFor="signup-email" className="ritual-label mb-1.5 block">
            Email address
          </label>
          <input
            id="signup-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@domain.com"
            className="ritual-input w-full px-3.5 py-2.5 text-[14px]"
          />
        </div>

        <div>
          <label htmlFor="signup-password" className="ritual-label mb-1.5 block">
            Password
          </label>
          <div className="relative">
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="ritual-input w-full py-2.5 pl-3.5 pr-10 text-[14px]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="signup-confirm" className="ritual-label mb-1.5 block">
            Confirm password
          </label>
          <input
            id="signup-confirm"
            type={showPassword ? 'text' : 'password'}
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter password"
            className="ritual-input w-full px-3.5 py-2.5 text-[14px]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="ritual-btn-primary mt-2 flex w-full items-center justify-center gap-2 py-2.5 text-[14px]"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              <span>Create account</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="mt-7 text-center text-[13px] text-[var(--text-secondary)]">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-medium text-[var(--text-primary)] underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthSplitLayout>
  );
}

export function ForgotPasswordPage() {
  const { toast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [devToken, setDevToken] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setDevToken('');
    setSubmitting(true);
    try {
      const res = await authApi.forgotPassword(email);
      setMessage(res.message);
      if (res.devResetToken) setDevToken(res.devResetToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start reset.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyToken = async () => {
    if (!devToken) return;
    await navigator.clipboard.writeText(devToken);
    setCopied(true);
    toast('Reset token copied.', 'success');
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AuthSplitLayout>
      <div className="mb-7">
        <h2 className="font-display text-[24px] font-semibold tracking-[-0.02em]">
          Reset password
        </h2>
        <p className="mt-1.5 text-[13.5px] text-[var(--text-secondary)]">
          Enter your email to generate a password reset token.
        </p>
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-[13px]">
          {error}
        </div>
      )}

      {message && (
        <div className="mb-5 space-y-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-secondary)] p-4 text-[13px]">
          <p>{message}</p>
          {devToken && (
            <div className="space-y-2.5">
              <p className="ritual-label">Reset Token (Local Dev)</p>
              <div className="flex items-center gap-2 rounded-md border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 py-2 font-mono text-[12px]">
                <span className="truncate">{devToken}</span>
                <button
                  type="button"
                  onClick={copyToken}
                  className="ml-auto shrink-0 rounded p-1 hover:bg-[var(--bg-hover)]"
                  aria-label="Copy token"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/reset-password?token=${encodeURIComponent(devToken)}`)}
                className="ritual-btn-primary w-full py-2 text-[13px]"
              >
                Continue to reset password
              </button>
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="forgot-email" className="ritual-label mb-1.5 block">
            Email address
          </label>
          <input
            id="forgot-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@domain.com"
            className="ritual-input w-full px-3.5 py-2.5 text-[14px]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="ritual-btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-[14px]"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Generate reset token'}
        </button>
      </form>

      <div className="mt-7 flex items-center justify-between text-[13px] text-[var(--text-secondary)]">
        <Link to="/login" className="hover:text-[var(--text-primary)] hover:underline">
          Back to sign in
        </Link>
        <Link to="/reset-password" className="hover:text-[var(--text-primary)] hover:underline">
          Have a token?
        </Link>
      </div>
    </AuthSplitLayout>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await authApi.resetPassword({ token, newPassword });
      toast('Password updated. You can sign in now.', 'success');
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout>
      <div className="mb-7">
        <h2 className="font-display text-[24px] font-semibold tracking-[-0.02em]">
          Set new password
        </h2>
        <p className="mt-1.5 text-[13.5px] text-[var(--text-secondary)]">
          Enter your reset token and choose a new password.
        </p>
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-[13px]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="reset-token" className="ritual-label mb-1.5 block">
            Reset token
          </label>
          <input
            id="reset-token"
            type="text"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Paste reset token"
            className="ritual-input w-full px-3.5 py-2.5 font-mono text-[13px]"
          />
        </div>

        <div>
          <label htmlFor="reset-new-pw" className="ritual-label mb-1.5 block">
            New password
          </label>
          <input
            id="reset-new-pw"
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimum 8 characters"
            className="ritual-input w-full px-3.5 py-2.5 text-[14px]"
          />
        </div>

        <div>
          <label htmlFor="reset-confirm-pw" className="ritual-label mb-1.5 block">
            Confirm new password
          </label>
          <input
            id="reset-confirm-pw"
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter new password"
            className="ritual-input w-full px-3.5 py-2.5 text-[14px]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="ritual-btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-[14px]"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Update password'}
        </button>
      </form>

      <p className="mt-7 text-center text-[13px] text-[var(--text-secondary)]">
        <Link to="/login" className="hover:text-[var(--text-primary)] hover:underline">
          Return to sign in
        </Link>
      </p>
    </AuthSplitLayout>
  );
}
