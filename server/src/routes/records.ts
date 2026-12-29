import { Router, Response } from 'express';
import { Types } from 'mongoose';
import { Habit } from '../models/Habit.js';
import { HabitRecord, HabitRecordStatus } from '../models/HabitRecord.js';
import { UserPreference } from '../models/UserPreference.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';
import { isValidDateStr, resolveToday } from '../services/dateUtils.js';
import {
  buildRecordMap,
  computeDaySummary,
  getCellState,
  getSnapshotForDate,
  serializeHabit,
  serializeRecord,
} from '../services/analyticsEngine.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const { start, end, habitId } = req.query as {
      start?: string;
      end?: string;
      habitId?: string;
    };

    const filter: Record<string, unknown> = { userId: req.userId };
    if (habitId && Types.ObjectId.isValid(habitId)) {
      filter.habitId = new Types.ObjectId(habitId);
    }
    if (isValidDateStr(start) || isValidDateStr(end)) {
      const dateCond: Record<string, string> = {};
      if (isValidDateStr(start)) dateCond.$gte = start;
      if (isValidDateStr(end)) dateCond.$lte = end;
      filter.date = dateCond;
    }

    const records = await HabitRecord.find(filter).sort({ date: -1 }).lean();
    res.json({ records: records.map(serializeRecord) });
  } catch (err) {
    console.error('Get records error:', err);
    res.status(500).json({ error: 'Could not load habit records.' });
  }
});

router.get('/day/:date', async (req: AuthRequest, res: Response) => {
  try {
    const date = String(req.params.date);
    if (!isValidDateStr(date)) {
      res.status(400).json({ error: 'Invalid date format (expected YYYY-MM-DD).' });
      return;
    }

    const today = resolveToday(req.query.today);
    const [habits, records, pref] = await Promise.all([
      Habit.find({ userId: req.userId }).sort({ archived: 1, order: 1, createdAt: 1 }).lean(),
      HabitRecord.find({ userId: req.userId }).lean(),
      UserPreference.findOne({ userId: req.userId }).lean(),
    ]);

    const firstDayOfWeek = pref?.firstDayOfWeek === 0 ? 0 : 1;
    const recordMap = buildRecordMap(records);
    const summary = computeDaySummary(habits, recordMap, date, today, firstDayOfWeek);

    const items = habits
      .map((habit) => {
        const cell = getCellState(habit, date, today, recordMap, firstDayOfWeek);
        return {
          habit: serializeHabit(habit),
          state: cell.state,
          snapshot: cell.snapshot,
          record: cell.record ? serializeRecord(cell.record) : null,
        };
      })
      .filter((item) => item.state !== 'not_scheduled' || item.record !== null);

    res.json({
      date,
      isFuture: date > today,
      summary,
      items,
    });
  } catch (err) {
    console.error('Get day records error:', err);
    res.status(500).json({ error: 'Could not load daily activity.' });
  }
});

router.put('/', async (req: AuthRequest, res: Response) => {
  try {
    const { habitId, date, status, progress, note, today: clientToday } = req.body as {
      habitId?: string;
      date?: string;
      status?: HabitRecordStatus;
      progress?: number;
      note?: string;
      today?: string;
    };

    if (!habitId || !Types.ObjectId.isValid(habitId)) {
      res.status(400).json({ error: 'Valid habitId is required.' });
      return;
    }

    if (!isValidDateStr(date)) {
      res.status(400).json({ error: 'Valid date (YYYY-MM-DD) is required.' });
      return;
    }

    const today = resolveToday(clientToday);
    if (date > today) {
      res.status(400).json({ error: 'Cannot record completions for future dates.' });
      return;
    }

    const habit = await Habit.findOne({ _id: habitId, userId: req.userId }).lean();
    if (!habit) {
      res.status(404).json({ error: 'Habit not found.' });
      return;
    }

    const snapshot = getSnapshotForDate(habit, date);
    const targetValue = snapshot?.targetValue ?? habit.targetValue ?? 1;

    let nextStatus: HabitRecordStatus = status || 'completed';
    if (!['completed', 'skipped', 'pending'].includes(nextStatus)) {
      res.status(400).json({ error: 'Status must be completed, skipped, or pending.' });
      return;
    }

    let nextProgress = typeof progress === 'number' && progress >= 0 ? progress : 0;

    if (habit.targetType !== 'binary' && typeof progress === 'number' && !status) {
      nextStatus = nextProgress >= targetValue ? 'completed' : 'pending';
    } else if (nextStatus === 'completed' && nextProgress === 0) {
      nextProgress = targetValue;
    } else if (nextStatus === 'pending' && typeof progress !== 'number') {
      nextProgress = 0;
    }

    const existing = await HabitRecord.findOne({
      userId: req.userId,
      habitId: habit._id,
      date,
    });

    const finalNote = typeof note === 'string' ? note.trim().slice(0, 500) : existing?.note ?? '';

    if (nextStatus === 'pending' && nextProgress === 0 && !finalNote) {
      if (existing) {
        await HabitRecord.deleteOne({ _id: existing._id });
      }
      res.json({
        record: {
          habitId: String(habit._id),
          date,
          status: 'pending',
          progress: 0,
          targetSnapshot: targetValue,
          note: '',
        },
      });
      return;
    }

    const updated = await HabitRecord.findOneAndUpdate(
      { userId: req.userId, habitId: habit._id, date },
      {
        $set: {
          status: nextStatus,
          progress: nextProgress,
          targetSnapshot: targetValue,
          note: finalNote,
        },
      },
      { upsert: true, new: true }
    );

    res.json({ record: serializeRecord(updated) });
  } catch (err) {
    console.error('Upsert record error:', err);
    res.status(500).json({ error: 'Could not save habit record.' });
  }
});

router.delete('/:habitId/:date', async (req: AuthRequest, res: Response) => {
  try {
    const habitId = String(req.params.habitId);
    const date = String(req.params.date);
    if (!Types.ObjectId.isValid(habitId) || !isValidDateStr(date)) {
      res.status(400).json({ error: 'Invalid habitId or date.' });
      return;
    }

    await HabitRecord.deleteOne({
      userId: req.userId,
      habitId: new Types.ObjectId(habitId),
      date,
    });

    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Could not reset habit record.' });
  }
});

export default router;
