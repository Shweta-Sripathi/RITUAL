import { Router, Response } from 'express';
import { UserPreference } from '../models/UserPreference.js';
import { Habit } from '../models/Habit.js';
import { HabitRecord } from '../models/HabitRecord.js';
import { Reflection } from '../models/Reflection.js';
import { User } from '../models/User.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

async function getOrCreatePrefs(userId: unknown) {
  let prefs = await UserPreference.findOne({ userId });
  if (!prefs) {
    prefs = await UserPreference.create({ userId });
  }
  return prefs;
}

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const prefs = await getOrCreatePrefs(req.userId);
    res.json({
      preferences: {
        theme: prefs.theme,
        firstDayOfWeek: prefs.firstDayOfWeek,
        dateFormat: prefs.dateFormat,
        timeFormat: prefs.timeFormat,
        defaultTrackerView: prefs.defaultTrackerView,
        notifications: prefs.notifications,
        customCategories: prefs.customCategories || [],
      },
    });
  } catch {
    res.status(500).json({ error: 'Could not load preferences.' });
  }
});

router.patch('/', async (req: AuthRequest, res: Response) => {
  try {
    const prefs = await getOrCreatePrefs(req.userId);
    const body = req.body as {
      theme?: 'light' | 'dark' | 'system';
      firstDayOfWeek?: 0 | 1;
      dateFormat?: 'MMM d, yyyy' | 'dd/MM/yyyy' | 'MM/dd/yyyy' | 'yyyy-MM-dd';
      timeFormat?: '12h' | '24h';
      defaultTrackerView?: 'heatmap' | 'matrix' | 'weekly';
      notifications?: {
        enabled?: boolean;
        dailyDigestTime?: string;
        streakReminders?: boolean;
        weeklyReflectionReminder?: boolean;
      };
      customCategories?: string[];
    };

    if (body.theme && ['light', 'dark', 'system'].includes(body.theme)) {
      prefs.theme = body.theme;
    }
    if (body.firstDayOfWeek === 0 || body.firstDayOfWeek === 1) {
      prefs.firstDayOfWeek = body.firstDayOfWeek;
    }
    if (
      body.dateFormat &&
      ['MMM d, yyyy', 'dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd'].includes(body.dateFormat)
    ) {
      prefs.dateFormat = body.dateFormat;
    }
    if (body.timeFormat && ['12h', '24h'].includes(body.timeFormat)) {
      prefs.timeFormat = body.timeFormat;
    }
    if (
      body.defaultTrackerView &&
      ['heatmap', 'matrix', 'weekly'].includes(body.defaultTrackerView)
    ) {
      prefs.defaultTrackerView = body.defaultTrackerView;
    }
    if (body.notifications) {
      if (typeof body.notifications.enabled === 'boolean') {
        prefs.notifications.enabled = body.notifications.enabled;
      }
      if (typeof body.notifications.dailyDigestTime === 'string') {
        prefs.notifications.dailyDigestTime = body.notifications.dailyDigestTime.slice(0, 10);
      }
      if (typeof body.notifications.streakReminders === 'boolean') {
        prefs.notifications.streakReminders = body.notifications.streakReminders;
      }
      if (typeof body.notifications.weeklyReflectionReminder === 'boolean') {
        prefs.notifications.weeklyReflectionReminder = body.notifications.weeklyReflectionReminder;
      }
    }
    if (Array.isArray(body.customCategories)) {
      prefs.customCategories = [
        ...new Set(
          body.customCategories
            .filter((c) => typeof c === 'string' && c.trim().length > 0)
            .map((c) => c.trim().slice(0, 40))
        ),
      ].slice(0, 20);
    }

    await prefs.save();

    res.json({
      preferences: {
        theme: prefs.theme,
        firstDayOfWeek: prefs.firstDayOfWeek,
        dateFormat: prefs.dateFormat,
        timeFormat: prefs.timeFormat,
        defaultTrackerView: prefs.defaultTrackerView,
        notifications: prefs.notifications,
        customCategories: prefs.customCategories || [],
      },
    });
  } catch (err) {
    console.error('Update preferences error:', err);
    res.status(500).json({ error: 'Could not update preferences.' });
  }
});

router.get('/export', async (req: AuthRequest, res: Response) => {
  try {
    const format = req.query.format === 'csv' ? 'csv' : 'json';
    const [user, prefs, habits, records, reflections] = await Promise.all([
      User.findById(req.userId).select('name email createdAt').lean(),
      UserPreference.findOne({ userId: req.userId }).lean(),
      Habit.find({ userId: req.userId }).sort({ createdAt: 1 }).lean(),
      HabitRecord.find({ userId: req.userId }).sort({ date: -1 }).lean(),
      Reflection.find({ userId: req.userId }).sort({ periodKey: -1 }).lean(),
    ]);

    if (format === 'csv') {
      const habitById = new Map(habits.map((h) => [String(h._id), h]));
      const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const header = ['Date', 'Habit', 'Category', 'Status', 'Progress', 'Target', 'Unit', 'Note'].join(',');
      const rows = records.map((r) => {
        const h = habitById.get(String(r.habitId));
        return [
          esc(r.date),
          esc(h?.name || 'Unknown'),
          esc(h?.category || ''),
          esc(r.status),
          esc(r.progress),
          esc(r.targetSnapshot || h?.targetValue || 1),
          esc(h?.targetUnit || ''),
          esc(r.note || ''),
        ].join(',');
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="ritual-records.csv"');
      res.send([header, ...rows].join('\n'));
      return;
    }

    const payload = {
      exportedAt: new Date().toISOString(),
      application: 'RITUAL — Progress, by practice.',
      user,
      preferences: prefs,
      habits,
      records,
      reflections,
    };

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="ritual-export.json"');
    res.send(JSON.stringify(payload, null, 2));
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ error: 'Could not export data.' });
  }
});

export default router;
