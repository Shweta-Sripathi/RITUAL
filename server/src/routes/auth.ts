import crypto from 'crypto';
import { Router, Response } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { User, IUser } from '../models/User.js';
import { UserPreference } from '../models/UserPreference.js';
import { Habit } from '../models/Habit.js';
import { HabitRecord } from '../models/HabitRecord.js';
import { Reflection } from '../models/Reflection.js';
import {
  AuthRequest,
  clearAuthCookie,
  requireAuth,
  setAuthCookie,
  signSessionToken,
} from '../middleware/auth.js';
import { env } from '../config/env.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: { error: 'Too many authentication attempts. Please try again shortly.' },
});

function sanitizeUser(user: IUser) {
  return {
    id: String(user._id),
    email: user.email,
    name: user.name || user.displayName || 'Member',
    avatarUrl: user.avatarUrl || '',
    createdAt: user.createdAt,
  };
}

async function ensurePreferences(userId: unknown) {
  let prefs = await UserPreference.findOne({ userId });
  if (!prefs) {
    prefs = await UserPreference.create({ userId });
  }
  return prefs;
}

router.post('/register', authLimiter, async (req, res: Response) => {
  try {
    const { name, email, password } = req.body as {
      name?: string;
      email?: string;
      password?: string;
    };

    if (!name?.trim() || !email?.trim() || !password) {
      res.status(400).json({ error: 'Name, email, and password are required.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }

    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const cleanName = name.trim();

    const user = await User.create({
      email: cleanEmail,
      username: cleanEmail, // keeps compatibility with any existing unique username index
      name: cleanName,
      displayName: cleanName,
      passwordHash,
    });

    await ensurePreferences(user._id);

    const token = signSessionToken(String(user._id), true);
    setAuthCookie(res, token, true);
    res.status(201).json({ user: sanitizeUser(user), token });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

router.post('/login', authLimiter, async (req, res: Response) => {
  try {
    const { email, password, rememberMe = true } = req.body as {
      email?: string;
      password?: string;
      rememberMe?: boolean;
    };

    if (!email?.trim() || !password) {
      res.status(400).json({ error: 'Please enter your email and password.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({
      $or: [{ email: cleanEmail }, { username: cleanEmail }],
    });

    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!user.name && user.displayName) {
      user.name = user.displayName;
      await user.save();
    }

    await ensurePreferences(user._id);

    const token = signSessionToken(String(user._id), Boolean(rememberMe));
    setAuthCookie(res, token, Boolean(rememberMe));
    res.json({ user: sanitizeUser(user), token });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

router.post('/logout', (_req, res: Response) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      clearAuthCookie(res);
      res.status(401).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  } catch {
    res.status(500).json({ error: 'Could not load your profile.' });
  }
});

router.patch('/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { name, email, avatarUrl } = req.body as {
      name?: string;
      email?: string;
      avatarUrl?: string;
    };

    const user = await User.findById(req.userId);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    if (typeof name === 'string' && name.trim()) {
      user.name = name.trim().slice(0, 80);
      user.displayName = user.name;
    }

    if (typeof email === 'string' && email.trim()) {
      const cleanEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      if (cleanEmail !== user.email) {
        const exists = await User.findOne({ email: cleanEmail, _id: { $ne: user._id } });
        if (exists) {
          res.status(409).json({ error: 'That email address is already in use.' });
          return;
        }
        user.email = cleanEmail;
        user.username = cleanEmail;
      }
    }

    if (typeof avatarUrl === 'string') {
      if (avatarUrl.length > 2_000_000) {
        res.status(400).json({ error: 'Profile image is too large (max ~1.5 MB).' });
        return;
      }
      user.avatarUrl = avatarUrl;
    }

    await user.save();
    res.json({ user: sanitizeUser(user) });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Could not update profile.' });
  }
});

router.post('/change-password', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };

    if (!currentPassword || !newPassword || newPassword.length < 8) {
      res.status(400).json({
        error: 'Current password and a new password of at least 8 characters are required.',
      });
      return;
    }

    const user = await User.findById(req.userId);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();
    res.json({ message: 'Password updated successfully.' });
  } catch {
    res.status(500).json({ error: 'Could not change password.' });
  }
});

router.post('/forgot-password', authLimiter, async (req, res: Response) => {
  try {
    const { email } = req.body as { email?: string };
    if (!email?.trim()) {
      res.status(400).json({ error: 'Please enter your email address.' });
      return;
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      res.json({
        message: 'If an account matches that email, a password reset code has been generated.',
      });
      return;
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetTokenHash = tokenHash;
    user.resetTokenExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    res.json({
      message: 'Password reset token generated (valid for 30 minutes).',
      ...(env.isProd ? {} : { devResetToken: rawToken }),
    });
  } catch {
    res.status(500).json({ error: 'Unable to start password reset.' });
  }
});

router.post('/reset-password', authLimiter, async (req, res: Response) => {
  try {
    const { token, newPassword } = req.body as { token?: string; newPassword?: string };
    if (!token?.trim() || !newPassword || newPassword.length < 8) {
      res.status(400).json({
        error: 'A valid reset token and a new password of at least 8 characters are required.',
      });
      return;
    }

    const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const user = await User.findOne({
      resetTokenHash: tokenHash,
      resetTokenExpires: { $gt: new Date() },
    });

    if (!user) {
      res.status(400).json({ error: 'Reset token is invalid or has expired.' });
      return;
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.resetTokenHash = undefined;
    user.resetTokenExpires = undefined;
    await user.save();

    res.json({ message: 'Your password has been reset. You may now sign in.' });
  } catch {
    res.status(500).json({ error: 'Could not reset password.' });
  }
});

router.delete('/account', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { password } = req.body as { password?: string };
    if (!password) {
      res.status(400).json({ error: 'Please confirm your password to delete your account.' });
      return;
    }

    const user = await User.findById(req.userId);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Incorrect password.' });
      return;
    }

    await Promise.all([
      HabitRecord.deleteMany({ userId: req.userId }),
      Habit.deleteMany({ userId: req.userId }),
      Reflection.deleteMany({ userId: req.userId }),
      UserPreference.deleteMany({ userId: req.userId }),
      User.deleteOne({ _id: req.userId }),
    ]);

    clearAuthCookie(res);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Could not delete account.' });
  }
});

export default router;
