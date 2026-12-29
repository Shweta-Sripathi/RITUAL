import { Router, Response } from 'express';
import { Habit } from '../models/Habit.js';
import { HabitRecord } from '../models/HabitRecord.js';
import { UserPreference } from '../models/UserPreference.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';
import { addDays, isValidDateStr, resolveToday } from '../services/dateUtils.js';
import {
  buildRecordMap,
  computeDaySummary,
  computeHabitStats,
  computeMonthlyAnalytics,
  computeOverallAnalytics,
  computeOverallStreaks,
  computeWeeklyAnalytics,
  computeYearlyHeatmap,
  getCellState,
  roundPct,
  serializeHabit,
  serializeRecord,
  STREAK_CRITERIA_EXPLANATION,
} from '../services/analyticsEngine.js';

const router = Router();
router.use(requireAuth);

async function loadUserData(req: AuthRequest) {
  const [habits, records, pref] = await Promise.all([
    Habit.find({ userId: req.userId }).sort({ archived: 1, order: 1, createdAt: 1 }).lean(),
    HabitRecord.find({ userId: req.userId }).lean(),
    UserPreference.findOne({ userId: req.userId }).lean(),
  ]);
  const firstDayOfWeek: 0 | 1 = pref?.firstDayOfWeek === 0 ? 0 : 1;
  return { habits, records, recordMap: buildRecordMap(records), firstDayOfWeek };
}

router.get('/overview', async (req: AuthRequest, res: Response) => {
  try {
    const today = resolveToday(req.query.today);
    const { habits, recordMap, firstDayOfWeek } = await loadUserData(req);

    const activeHabits = habits.filter((h) => !h.archived);
    const todaySummary = computeDaySummary(habits, recordMap, today, today, firstDayOfWeek);
    const yesterdaySummary = computeDaySummary(
      habits,
      recordMap,
      addDays(today, -1),
      today,
      firstDayOfWeek
    );

    const { currentStreak, longestStreak } = computeOverallStreaks(
      habits,
      recordMap,
      today,
      firstDayOfWeek
    );

    // Overall consistency across all scheduled occurrences
    let totalCompleted = 0;
    let totalScheduled = 0;
    for (const h of habits) {
      const s = computeHabitStats(h, recordMap, today, firstDayOfWeek);
      totalCompleted += s.totalCompleted;
      totalScheduled += s.totalScheduled;
    }
    const overallConsistency = roundPct(totalCompleted, totalScheduled);

    // Today's scheduled habits
    const todaysHabits = activeHabits
      .map((h) => {
        const cell = getCellState(h, today, today, recordMap, firstDayOfWeek);
        const stats = computeHabitStats(h, recordMap, today, firstDayOfWeek);
        return {
          habit: serializeHabit(h, stats),
          state: cell.state,
          snapshot: cell.snapshot,
          record: cell.record ? serializeRecord(cell.record) : null,
        };
      })
      .filter((item) => item.state !== 'not_scheduled');

    // Weekly snapshot (current week containing today)
    const weeklySnapshot = computeWeeklyAnalytics(habits, recordMap, today, today, firstDayOfWeek);

    // Compact heatmap preview (last 140 days / ~20 weeks ending today)
    const previewDays = [];
    for (let i = 139; i >= 0; i--) {
      const d = addDays(today, -i);
      previewDays.push(computeDaySummary(habits, recordMap, d, today, firstDayOfWeek));
    }

    res.json({
      today,
      stats: {
        activeHabits: activeHabits.length,
        archivedHabits: habits.length - activeHabits.length,
        todayCompletion: todaySummary.percentage,
        todayDeltaVsYesterday:
          yesterdaySummary.scheduled > 0
            ? Math.round((todaySummary.percentage - yesterdaySummary.percentage) * 10) / 10
            : null,
        currentStreak,
        longestStreak,
        streakCriteriaExplanation: STREAK_CRITERIA_EXPLANATION,
        overallConsistency,
        totalCompleted,
        totalScheduled,
      },
      dailyProgress: todaySummary,
      todaysHabits,
      weeklySnapshot,
      heatmapPreview: previewDays,
    });
  } catch (err) {
    console.error('Overview analytics error:', err);
    res.status(500).json({ error: 'Could not compute overview metrics.' });
  }
});

router.get('/heatmap', async (req: AuthRequest, res: Response) => {
  try {
    const today = resolveToday(req.query.today);
    const defaultYear = Number(today.slice(0, 4));
    const parsedYear = Number(req.query.year);
    const year =
      Number.isInteger(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100
        ? parsedYear
        : defaultYear;

    const { habits, recordMap, firstDayOfWeek } = await loadUserData(req);
    const data = computeYearlyHeatmap(habits, recordMap, year, today, firstDayOfWeek);
    res.json(data);
  } catch (err) {
    console.error('Heatmap error:', err);
    res.status(500).json({ error: 'Could not compute yearly heatmap.' });
  }
});

router.get('/weekly', async (req: AuthRequest, res: Response) => {
  try {
    const today = resolveToday(req.query.today);
    const anchorDate = isValidDateStr(req.query.date) ? req.query.date : today;
    const { habits, recordMap, firstDayOfWeek } = await loadUserData(req);
    const data = computeWeeklyAnalytics(habits, recordMap, anchorDate, today, firstDayOfWeek);
    res.json(data);
  } catch (err) {
    console.error('Weekly analytics error:', err);
    res.status(500).json({ error: 'Could not compute weekly analytics.' });
  }
});

router.get('/monthly', async (req: AuthRequest, res: Response) => {
  try {
    const today = resolveToday(req.query.today);
    const defaultYear = Number(today.slice(0, 4));
    const defaultMonth = Number(today.slice(5, 7));

    const parsedYear = Number(req.query.year);
    const parsedMonth = Number(req.query.month);
    const year =
      Number.isInteger(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100
        ? parsedYear
        : defaultYear;
    const month =
      Number.isInteger(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12
        ? parsedMonth
        : defaultMonth;

    const { habits, recordMap, firstDayOfWeek } = await loadUserData(req);
    const data = computeMonthlyAnalytics(habits, recordMap, year, month, today, firstDayOfWeek);
    res.json(data);
  } catch (err) {
    console.error('Monthly analytics error:', err);
    res.status(500).json({ error: 'Could not compute monthly analytics.' });
  }
});

router.get('/overall', async (req: AuthRequest, res: Response) => {
  try {
    const today = resolveToday(req.query.today);
    const { habits, recordMap, firstDayOfWeek } = await loadUserData(req);
    const data = computeOverallAnalytics(habits, recordMap, today, firstDayOfWeek);
    res.json(data);
  } catch (err) {
    console.error('Overall analytics error:', err);
    res.status(500).json({ error: 'Could not compute overall analytics.' });
  }
});

export default router;
