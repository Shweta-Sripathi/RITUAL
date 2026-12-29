import { Router, Response } from 'express';
import { Types } from 'mongoose';
import { Habit, FrequencyType, TargetType } from '../models/Habit.js';
import { HabitRecord } from '../models/HabitRecord.js';
import { UserPreference } from '../models/UserPreference.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';
import { isValidDateStr, resolveToday } from '../services/dateUtils.js';
import {
  buildRecordMap,
  computeHabitStats,
  serializeHabit,
  serializeRecord,
} from '../services/analyticsEngine.js';

const router = Router();
router.use(requireAuth);

const VALID_FREQUENCIES: FrequencyType[] = ['daily', 'weekdays', 'custom_weekly'];
const VALID_TARGETS: TargetType[] = ['binary', 'numeric', 'duration'];

async function getFirstDayOfWeek(userId: Types.ObjectId): Promise<0 | 1> {
  const pref = await UserPreference.findOne({ userId }).lean();
  return pref?.firstDayOfWeek === 0 ? 0 : 1;
}

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const today = resolveToday(req.query.today);
    const status = String(req.query.status || 'all');
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    const filter: Record<string, unknown> = { userId: req.userId };
    if (status === 'active') filter.archived = false;
    else if (status === 'archived') filter.archived = true;
    if (category && category !== 'All') filter.category = category;

    const [habits, records, firstDayOfWeek] = await Promise.all([
      Habit.find(filter).sort({ archived: 1, order: 1, createdAt: -1 }).lean(),
      HabitRecord.find({ userId: req.userId }).lean(),
      getFirstDayOfWeek(req.userId!),
    ]);

    const recordMap = buildRecordMap(records);
    let results = habits.map((h) => {
      const stats = computeHabitStats(h, recordMap, today, firstDayOfWeek);
      return serializeHabit(h, stats);
    });

    if (search) {
      results = results.filter(
        (h) =>
          h.name.toLowerCase().includes(search) ||
          h.description.toLowerCase().includes(search) ||
          h.category.toLowerCase().includes(search)
      );
    }

    res.json({ habits: results });
  } catch (err) {
    console.error('List habits error:', err);
    res.status(500).json({ error: 'Could not load habits.' });
  }
});

router.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Invalid habit ID.' });
      return;
    }

    const today = resolveToday(req.query.today);
    const habit = await Habit.findOne({ _id: id, userId: req.userId }).lean();
    if (!habit) {
      res.status(404).json({ error: 'Habit not found.' });
      return;
    }

    const [records, firstDayOfWeek] = await Promise.all([
      HabitRecord.find({ userId: req.userId, habitId: habit._id })
        .sort({ date: -1 })
        .lean(),
      getFirstDayOfWeek(req.userId!),
    ]);

    const recordMap = buildRecordMap(records);
    const stats = computeHabitStats(habit, recordMap, today, firstDayOfWeek);

    res.json({
      habit: serializeHabit(habit, stats),
      recentRecords: records.slice(0, 30).map(serializeRecord),
    });
  } catch (err) {
    console.error('Get habit error:', err);
    res.status(500).json({ error: 'Could not load habit details.' });
  }
});

router.post('/', async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body as {
      name?: string;
      description?: string;
      category?: string;
      icon?: string;
      frequencyType?: FrequencyType;
      scheduledDays?: number[];
      daysPerWeek?: number;
      targetType?: TargetType;
      targetValue?: number;
      targetUnit?: string;
      startDate?: string;
      reminderTime?: string;
      notes?: string;
      today?: string;
    };

    if (!body.name?.trim()) {
      res.status(400).json({ error: 'Habit name is required.' });
      return;
    }

    const today = resolveToday(body.today);
    const startDate = isValidDateStr(body.startDate) ? body.startDate : today;
    const frequencyType: FrequencyType = VALID_FREQUENCIES.includes(body.frequencyType as FrequencyType)
      ? (body.frequencyType as FrequencyType)
      : 'daily';

    let scheduledDays = [0, 1, 2, 3, 4, 5, 6];
    if (frequencyType === 'weekdays') {
      const cleaned = Array.isArray(body.scheduledDays)
        ? [...new Set(body.scheduledDays.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))]
        : [];
      if (cleaned.length === 0) {
        res.status(400).json({ error: 'Select at least one weekday for this habit.' });
        return;
      }
      scheduledDays = cleaned.sort((a, b) => a - b);
    }

    const daysPerWeek =
      frequencyType === 'custom_weekly'
        ? Math.min(7, Math.max(1, Number(body.daysPerWeek) || 3))
        : frequencyType === 'weekdays'
        ? scheduledDays.length
        : 7;

    const targetType: TargetType = VALID_TARGETS.includes(body.targetType as TargetType)
      ? (body.targetType as TargetType)
      : 'binary';

    const targetValue =
      targetType === 'binary' ? 1 : Math.max(1, Number(body.targetValue) || 1);
    const targetUnit =
      targetType === 'binary'
        ? ''
        : (body.targetUnit?.trim() || (targetType === 'duration' ? 'min' : 'units')).slice(0, 30);

    const existingCount = await Habit.countDocuments({ userId: req.userId });

    const habit = await Habit.create({
      userId: req.userId,
      name: body.name.trim().slice(0, 100),
      description: (body.description || '').trim().slice(0, 400),
      category: (body.category || 'Personal').trim().slice(0, 40),
      icon: (body.icon || 'target').trim().slice(0, 40),
      frequencyType,
      scheduledDays,
      daysPerWeek,
      targetType,
      targetValue,
      targetUnit,
      startDate,
      reminderTime: (body.reminderTime || '').trim().slice(0, 10),
      notes: (body.notes || '').trim().slice(0, 1000),
      order: existingCount,
      scheduleHistory: [
        {
          effectiveFrom: startDate,
          frequencyType,
          scheduledDays,
          daysPerWeek,
          targetType,
          targetValue,
          targetUnit,
        },
      ],
    });

    const firstDayOfWeek = await getFirstDayOfWeek(req.userId!);
    const stats = computeHabitStats(habit.toObject(), new Map(), today, firstDayOfWeek);

    res.status(201).json({ habit: serializeHabit(habit, stats) });
  } catch (err) {
    console.error('Create habit error:', err);
    res.status(500).json({ error: 'Could not create habit.' });
  }
});

router.patch('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Invalid habit ID.' });
      return;
    }

    const habit = await Habit.findOne({ _id: id, userId: req.userId });
    if (!habit) {
      res.status(404).json({ error: 'Habit not found.' });
      return;
    }

    const body = req.body as {
      name?: string;
      description?: string;
      category?: string;
      icon?: string;
      frequencyType?: FrequencyType;
      scheduledDays?: number[];
      daysPerWeek?: number;
      targetType?: TargetType;
      targetValue?: number;
      targetUnit?: string;
      startDate?: string;
      reminderTime?: string;
      notes?: string;
      today?: string;
    };

    const today = resolveToday(body.today);
    let scheduleChanged = false;

    if (typeof body.name === 'string' && body.name.trim()) {
      habit.name = body.name.trim().slice(0, 100);
    }
    if (typeof body.description === 'string') {
      habit.description = body.description.trim().slice(0, 400);
    }
    if (typeof body.category === 'string' && body.category.trim()) {
      habit.category = body.category.trim().slice(0, 40);
    }
    if (typeof body.icon === 'string' && body.icon.trim()) {
      habit.icon = body.icon.trim().slice(0, 40);
    }
    if (typeof body.reminderTime === 'string') {
      habit.reminderTime = body.reminderTime.trim().slice(0, 10);
    }
    if (typeof body.notes === 'string') {
      habit.notes = body.notes.trim().slice(0, 1000);
    }
    if (isValidDateStr(body.startDate)) {
      habit.startDate = body.startDate;
    }

    const nextFrequency =
      body.frequencyType && VALID_FREQUENCIES.includes(body.frequencyType)
        ? body.frequencyType
        : habit.frequencyType;

    let nextScheduledDays = habit.scheduledDays;
    if (nextFrequency === 'weekdays') {
      if (Array.isArray(body.scheduledDays)) {
        const cleaned = [
          ...new Set(body.scheduledDays.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)),
        ].sort((a, b) => a - b);
        if (cleaned.length === 0) {
          res.status(400).json({ error: 'Select at least one weekday for this habit.' });
          return;
        }
        nextScheduledDays = cleaned;
      }
    } else if (nextFrequency === 'daily') {
      nextScheduledDays = [0, 1, 2, 3, 4, 5, 6];
    }

    const nextDaysPerWeek =
      nextFrequency === 'custom_weekly'
        ? Math.min(7, Math.max(1, Number(body.daysPerWeek ?? habit.daysPerWeek) || 3))
        : nextFrequency === 'weekdays'
        ? nextScheduledDays.length
        : 7;

    const nextTargetType =
      body.targetType && VALID_TARGETS.includes(body.targetType)
        ? body.targetType
        : habit.targetType;
    const nextTargetValue =
      nextTargetType === 'binary'
        ? 1
        : Math.max(1, Number(body.targetValue ?? habit.targetValue) || 1);
    const nextTargetUnit =
      nextTargetType === 'binary'
        ? ''
        : (body.targetUnit ?? habit.targetUnit ?? '').trim().slice(0, 30);

    if (
      nextFrequency !== habit.frequencyType ||
      JSON.stringify(nextScheduledDays) !== JSON.stringify(habit.scheduledDays) ||
      nextDaysPerWeek !== habit.daysPerWeek ||
      nextTargetType !== habit.targetType ||
      nextTargetValue !== habit.targetValue ||
      nextTargetUnit !== habit.targetUnit
    ) {
      scheduleChanged = true;
    }

    habit.frequencyType = nextFrequency;
    habit.scheduledDays = nextScheduledDays;
    habit.daysPerWeek = nextDaysPerWeek;
    habit.targetType = nextTargetType;
    habit.targetValue = nextTargetValue;
    habit.targetUnit = nextTargetUnit;

    // Historical record protection: append or update snapshot effective from today
    if (scheduleChanged) {
      if (!habit.scheduleHistory || habit.scheduleHistory.length === 0) {
        habit.scheduleHistory = [
          {
            effectiveFrom: habit.startDate,
            frequencyType: nextFrequency,
            scheduledDays: nextScheduledDays,
            daysPerWeek: nextDaysPerWeek,
            targetType: nextTargetType,
            targetValue: nextTargetValue,
            targetUnit: nextTargetUnit,
          },
        ];
      } else {
        const effectiveDate = today < habit.startDate ? habit.startDate : today;
        const existingIdx = habit.scheduleHistory.findIndex(
          (s) => s.effectiveFrom === effectiveDate
        );
        const newSnap = {
          effectiveFrom: effectiveDate,
          frequencyType: nextFrequency,
          scheduledDays: nextScheduledDays,
          daysPerWeek: nextDaysPerWeek,
          targetType: nextTargetType,
          targetValue: nextTargetValue,
          targetUnit: nextTargetUnit,
        };
        if (existingIdx >= 0) {
          habit.scheduleHistory[existingIdx] = newSnap;
        } else {
          habit.scheduleHistory.push(newSnap);
        }
      }
    }

    await habit.save();

    const [records, firstDayOfWeek] = await Promise.all([
      HabitRecord.find({ userId: req.userId, habitId: habit._id }).lean(),
      getFirstDayOfWeek(req.userId!),
    ]);
    const stats = computeHabitStats(habit.toObject(), buildRecordMap(records), today, firstDayOfWeek);

    res.json({ habit: serializeHabit(habit, stats) });
  } catch (err) {
    console.error('Update habit error:', err);
    res.status(500).json({ error: 'Could not update habit.' });
  }
});

router.post('/:id/archive', async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Invalid habit ID.' });
      return;
    }

    const today = resolveToday(req.body?.today ?? req.query.today);
    const habit = await Habit.findOne({ _id: id, userId: req.userId });
    if (!habit) {
      res.status(404).json({ error: 'Habit not found.' });
      return;
    }

    habit.archived = true;
    habit.archivedAt = today;
    await habit.save();

    const [records, firstDayOfWeek] = await Promise.all([
      HabitRecord.find({ userId: req.userId, habitId: habit._id }).lean(),
      getFirstDayOfWeek(req.userId!),
    ]);
    const stats = computeHabitStats(habit.toObject(), buildRecordMap(records), today, firstDayOfWeek);

    res.json({ habit: serializeHabit(habit, stats) });
  } catch {
    res.status(500).json({ error: 'Could not archive habit.' });
  }
});

router.post('/:id/restore', async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Invalid habit ID.' });
      return;
    }

    const today = resolveToday(req.body?.today ?? req.query.today);
    const habit = await Habit.findOne({ _id: id, userId: req.userId });
    if (!habit) {
      res.status(404).json({ error: 'Habit not found.' });
      return;
    }

    habit.archived = false;
    habit.archivedAt = null;
    await habit.save();

    const [records, firstDayOfWeek] = await Promise.all([
      HabitRecord.find({ userId: req.userId, habitId: habit._id }).lean(),
      getFirstDayOfWeek(req.userId!),
    ]);
    const stats = computeHabitStats(habit.toObject(), buildRecordMap(records), today, firstDayOfWeek);

    res.json({ habit: serializeHabit(habit, stats) });
  } catch {
    res.status(500).json({ error: 'Could not restore habit.' });
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Invalid habit ID.' });
      return;
    }

    const habit = await Habit.findOneAndDelete({ _id: id, userId: req.userId });
    if (!habit) {
      res.status(404).json({ error: 'Habit not found.' });
      return;
    }

    await HabitRecord.deleteMany({ userId: req.userId, habitId: habit._id });
    res.json({ ok: true, id });
  } catch {
    res.status(500).json({ error: 'Could not delete habit.' });
  }
});

export default router;
