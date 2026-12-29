import { IHabit, IScheduleSnapshot } from '../models/Habit.js';
import { IHabitRecord } from '../models/HabitRecord.js';
import {
  addDays,
  enumerateDates,
  getDayOfWeek,
  getMonthDates,
  getWeekDates,
  getWeekStart,
  getYearDates,
  MONTH_SHORT,
  WEEKDAY_NAMES,
  WEEKDAY_SHORT,
} from './dateUtils.js';

export type PlainHabit = {
  _id: unknown;
  name: string;
  description: string;
  category: string;
  icon: string;
  frequencyType: 'daily' | 'weekdays' | 'custom_weekly';
  scheduledDays: number[];
  daysPerWeek: number;
  targetType: 'binary' | 'numeric' | 'duration';
  targetValue: number;
  targetUnit: string;
  startDate: string;
  reminderTime: string;
  notes: string;
  archived: boolean;
  archivedAt: string | null;
  order: number;
  scheduleHistory?: IScheduleSnapshot[];
};

export type PlainRecord = {
  _id?: unknown;
  habitId: unknown;
  date: string;
  status: 'completed' | 'skipped' | 'pending';
  progress: number;
  targetSnapshot?: number;
  note?: string;
};

export interface StreakInterval {
  startDate: string;
  endDate: string;
  length: number;
}

export interface HabitComputedStats {
  habitId: string;
  currentStreak: number;
  longestStreak: number;
  totalCompleted: number;
  totalSkipped: number;
  totalScheduled: number;
  completionRate: number;
  streakHistory: StreakInterval[];
}

export type CellState = 'completed' | 'skipped' | 'pending' | 'missed' | 'not_scheduled';

export const STREAK_CRITERIA_EXPLANATION =
  'A daily streak counts consecutive scheduled days where at least 50% of scheduled habits are completed. Unscheduled days never break your streak.';

export function buildRecordMap(records: PlainRecord[]): Map<string, PlainRecord> {
  const map = new Map<string, PlainRecord>();
  for (const rec of records) {
    map.set(`${String(rec.habitId)}|${rec.date}`, rec);
  }
  return map;
}

export function getSnapshotForDate(habit: PlainHabit, dateStr: string): IScheduleSnapshot | null {
  if (dateStr < habit.startDate) return null;
  if (habit.archived && habit.archivedAt && dateStr > habit.archivedAt) return null;

  const history = habit.scheduleHistory || [];
  if (history.length === 0) {
    return {
      effectiveFrom: habit.startDate,
      frequencyType: habit.frequencyType,
      scheduledDays: habit.scheduledDays,
      daysPerWeek: habit.daysPerWeek,
      targetType: habit.targetType,
      targetValue: habit.targetValue,
      targetUnit: habit.targetUnit,
    };
  }

  const sorted = [...history].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  let chosen = sorted[0];
  for (const snap of sorted) {
    if (snap.effectiveFrom <= dateStr) {
      chosen = snap;
    } else {
      break;
    }
  }
  return chosen;
}

/**
 * Determines whether a habit is scheduled on a specific date.
 * For custom_weekly habits (e.g., 3 days/week), once the weekly quota is met on other days
 * of that week, remaining unrecorded days in that week act as rest days (not_scheduled).
 */
export function isHabitScheduledOnDate(
  habit: PlainHabit,
  dateStr: string,
  recordMap: Map<string, PlainRecord>,
  firstDayOfWeek: 0 | 1 = 1
): { scheduled: boolean; snapshot: IScheduleSnapshot | null } {
  const snapshot = getSnapshotForDate(habit, dateStr);
  if (!snapshot) return { scheduled: false, snapshot: null };

  if (snapshot.frequencyType === 'daily') {
    return { scheduled: true, snapshot };
  }

  if (snapshot.frequencyType === 'weekdays') {
    const dow = getDayOfWeek(dateStr);
    const days = snapshot.scheduledDays?.length ? snapshot.scheduledDays : [0, 1, 2, 3, 4, 5, 6];
    return { scheduled: days.includes(dow), snapshot };
  }

  // custom_weekly: check how many completions exist in this calendar week
  const hid = String(habit._id);
  const rec = recordMap.get(`${hid}|${dateStr}`);
  if (rec && (rec.status === 'completed' || rec.status === 'skipped')) {
    return { scheduled: true, snapshot };
  }

  const weekDates = getWeekDates(dateStr, firstDayOfWeek);
  let completedThisWeek = 0;
  for (const d of weekDates) {
    const r = recordMap.get(`${hid}|${d}`);
    if (r?.status === 'completed') completedThisWeek++;
  }

  if (completedThisWeek >= snapshot.daysPerWeek) {
    // Weekly goal already reached — unlogged remaining days are earned rest days
    return { scheduled: false, snapshot };
  }

  return { scheduled: true, snapshot };
}

export function getCellState(
  habit: PlainHabit,
  dateStr: string,
  today: string,
  recordMap: Map<string, PlainRecord>,
  firstDayOfWeek: 0 | 1 = 1
): {
  state: CellState;
  record: PlainRecord | null;
  snapshot: IScheduleSnapshot | null;
} {
  const { scheduled, snapshot } = isHabitScheduledOnDate(habit, dateStr, recordMap, firstDayOfWeek);
  const record = recordMap.get(`${String(habit._id)}|${dateStr}`) || null;

  if (!scheduled) {
    return { state: 'not_scheduled', record, snapshot };
  }

  if (record?.status === 'completed') {
    return { state: 'completed', record, snapshot };
  }
  if (record?.status === 'skipped') {
    return { state: 'skipped', record, snapshot };
  }

  if (dateStr < today) {
    return { state: 'missed', record, snapshot };
  }
  return { state: 'pending', record, snapshot };
}

export function roundPct(completed: number, scheduled: number): number {
  if (scheduled <= 0) return 0;
  return Math.min(100, Math.round((completed / scheduled) * 1000) / 10);
}

/**
 * Counts scheduled, completed, and skipped occurrences for a habit over an explicit date list.
 * Respects custom_weekly quotas per week so completion rates are always exact and never > 100%.
 */
export function computeHabitPeriodCounts(
  habit: PlainHabit,
  dates: string[],
  today: string,
  recordMap: Map<string, PlainRecord>,
  firstDayOfWeek: 0 | 1 = 1
): { scheduled: number; completed: number; skipped: number; missed: number; pending: number } {
  const hid = String(habit._id);
  const validDates = dates.filter((d) => d <= today);
  if (validDates.length === 0) {
    return { scheduled: 0, completed: 0, skipped: 0, missed: 0, pending: 0 };
  }

  let scheduled = 0;
  let completed = 0;
  let skipped = 0;
  let missed = 0;
  let pending = 0;

  // Group custom_weekly dates by week start so weekly quota is respected accurately
  const customWeeks = new Map<
    string,
    { quota: number; activeDays: number; completed: number; skipped: number; hasTodayPending: boolean }
  >();

  for (const d of validDates) {
    const snap = getSnapshotForDate(habit, d);
    if (!snap) continue;
    const rec = recordMap.get(`${hid}|${d}`);

    if (snap.frequencyType === 'custom_weekly') {
      const wk = getWeekStart(d, firstDayOfWeek);
      let entry = customWeeks.get(wk);
      if (!entry) {
        entry = { quota: snap.daysPerWeek, activeDays: 0, completed: 0, skipped: 0, hasTodayPending: false };
        customWeeks.set(wk, entry);
      }
      entry.activeDays++;
      entry.quota = snap.daysPerWeek;
      if (rec?.status === 'completed') entry.completed++;
      else if (rec?.status === 'skipped') entry.skipped++;
      else if (d === today) entry.hasTodayPending = true;
    } else {
      const isSched =
        snap.frequencyType === 'daily' ||
        (snap.scheduledDays?.length ? snap.scheduledDays : [0, 1, 2, 3, 4, 5, 6]).includes(
          getDayOfWeek(d)
        );
      if (!isSched) continue;
      scheduled++;
      if (rec?.status === 'completed') completed++;
      else if (rec?.status === 'skipped') skipped++;
      else if (d === today) pending++;
      else missed++;
    }
  }

  for (const entry of customWeeks.values()) {
    const expected = Math.min(entry.quota, entry.activeDays);
    const effCompleted = entry.completed;
    const effScheduled = Math.max(expected, effCompleted);
    scheduled += effScheduled;
    completed += effCompleted;
    skipped += entry.skipped;
    const remaining = Math.max(0, effScheduled - effCompleted - entry.skipped);
    if (entry.hasTodayPending && remaining > 0) {
      pending += 1;
      missed += Math.max(0, remaining - 1);
    } else {
      missed += remaining;
    }
  }

  return { scheduled, completed, skipped, missed, pending };
}

export function computeHabitStats(
  habit: PlainHabit,
  recordMap: Map<string, PlainRecord>,
  today: string,
  firstDayOfWeek: 0 | 1 = 1
): HabitComputedStats {
  const hid = String(habit._id);
  const endDate =
    habit.archived && habit.archivedAt && habit.archivedAt < today ? habit.archivedAt : today;

  if (habit.startDate > endDate) {
    return {
      habitId: hid,
      currentStreak: 0,
      longestStreak: 0,
      totalCompleted: 0,
      totalSkipped: 0,
      totalScheduled: 0,
      completionRate: 0,
      streakHistory: [],
    };
  }

  const allDates = enumerateDates(habit.startDate, endDate);
  const counts = computeHabitPeriodCounts(habit, allDates, today, recordMap, firstDayOfWeek);

  // Build streak runs respecting scheduled frequency
  const streakHistory: StreakInterval[] = [];
  let runLen = 0;
  let runStart = '';
  let runEnd = '';

  const flushRun = () => {
    if (runLen > 0) {
      streakHistory.push({ startDate: runStart, endDate: runEnd, length: runLen });
      runLen = 0;
      runStart = '';
      runEnd = '';
    }
  };

  for (const d of allDates) {
    const snap = getSnapshotForDate(habit, d);
    if (!snap) continue;
    const rec = recordMap.get(`${hid}|${d}`);
    const isCompleted = rec?.status === 'completed';

    if (snap.frequencyType === 'custom_weekly') {
      // For custom_weekly, completing any day extends the streak; only break at the end of a full past week if quota wasn't met
      if (isCompleted) {
        if (runLen === 0) runStart = d;
        runLen++;
        runEnd = d;
      } else {
        // Check if this is the final day of a past week where weekly quota was NOT met
        const weekDates = getWeekDates(d, firstDayOfWeek);
        const isLastDayOfWeek = weekDates[6] === d;
        if (isLastDayOfWeek && d < today) {
          let weekCompleted = 0;
          let activeDaysInWeek = 0;
          for (const wd of weekDates) {
            if (getSnapshotForDate(habit, wd)) activeDaysInWeek++;
            if (recordMap.get(`${hid}|${wd}`)?.status === 'completed') weekCompleted++;
          }
          const required = Math.min(snap.daysPerWeek, activeDaysInWeek);
          if (weekCompleted < required) {
            flushRun();
          }
        }
      }
      continue;
    }

    const isSched =
      snap.frequencyType === 'daily' ||
      (snap.scheduledDays?.length ? snap.scheduledDays : [0, 1, 2, 3, 4, 5, 6]).includes(
        getDayOfWeek(d)
      );

    if (!isSched) continue;

    if (isCompleted) {
      if (runLen === 0) runStart = d;
      runLen++;
      runEnd = d;
    } else if (d === today && rec?.status !== 'skipped') {
      // Today is still pending — do not terminate an active streak yet
    } else {
      flushRun();
    }
  }

  const activeTailLength = runLen;
  flushRun();

  const longestStreak = streakHistory.reduce((max, s) => Math.max(max, s.length), 0);
  const currentStreak = habit.archived ? 0 : activeTailLength;

  return {
    habitId: hid,
    currentStreak,
    longestStreak,
    totalCompleted: counts.completed,
    totalSkipped: counts.skipped,
    totalScheduled: counts.scheduled,
    completionRate: roundPct(counts.completed, counts.scheduled),
    streakHistory: streakHistory.slice(-12).reverse(),
  };
}

export interface DaySummary {
  date: string;
  scheduled: number;
  completed: number;
  skipped: number;
  pending: number;
  missed: number;
  percentage: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export function percentageToLevel(percentage: number, scheduled: number): 0 | 1 | 2 | 3 | 4 {
  if (scheduled <= 0 || percentage <= 0) return 0;
  if (percentage <= 25) return 1;
  if (percentage <= 50) return 2;
  if (percentage < 80) return 3;
  return 4;
}

export function computeDaySummary(
  habits: PlainHabit[],
  recordMap: Map<string, PlainRecord>,
  dateStr: string,
  today: string,
  firstDayOfWeek: 0 | 1 = 1
): DaySummary {
  let scheduled = 0;
  let completed = 0;
  let skipped = 0;
  let pending = 0;
  let missed = 0;

  for (const habit of habits) {
    const { state } = getCellState(habit, dateStr, today, recordMap, firstDayOfWeek);
    if (state === 'not_scheduled') continue;
    scheduled++;
    if (state === 'completed') completed++;
    else if (state === 'skipped') skipped++;
    else if (state === 'pending') pending++;
    else if (state === 'missed') missed++;
  }

  const percentage = dateStr > today ? 0 : roundPct(completed, scheduled);
  const level = dateStr > today ? 0 : percentageToLevel(percentage, scheduled);

  return {
    date: dateStr,
    scheduled,
    completed,
    skipped,
    pending,
    missed,
    percentage,
    level,
  };
}

export function computeOverallStreaks(
  habits: PlainHabit[],
  recordMap: Map<string, PlainRecord>,
  today: string,
  firstDayOfWeek: 0 | 1 = 1
): { currentStreak: number; longestStreak: number } {
  if (habits.length === 0) return { currentStreak: 0, longestStreak: 0 };

  const earliestStart = habits.reduce(
    (min, h) => (h.startDate < min ? h.startDate : min),
    habits[0].startDate
  );

  if (earliestStart > today) return { currentStreak: 0, longestStreak: 0 };

  const allDates = enumerateDates(earliestStart, today);
  let longest = 0;
  let running = 0;

  for (const d of allDates) {
    const summary = computeDaySummary(habits, recordMap, d, today, firstDayOfWeek);
    if (summary.scheduled === 0) {
      // Unscheduled day does not break streak
      continue;
    }

    const meetsCriteria =
      summary.completed > 0 && summary.completed >= Math.ceil(summary.scheduled * 0.5);

    if (meetsCriteria) {
      running++;
      if (running > longest) longest = running;
    } else if (d === today && summary.pending > 0) {
      // Today still has pending habits — keep running streak alive
    } else {
      running = 0;
    }
  }

  return { currentStreak: running, longestStreak: longest };
}

export function computeYearlyHeatmap(
  habits: PlainHabit[],
  recordMap: Map<string, PlainRecord>,
  year: number,
  today: string,
  firstDayOfWeek: 0 | 1 = 1
) {
  const dates = getYearDates(year);
  const days = dates.map((d) => computeDaySummary(habits, recordMap, d, today, firstDayOfWeek));

  let totalCompleted = 0;
  let totalScheduled = 0;
  let activeDays = 0;
  let perfectDays = 0;

  for (const day of days) {
    if (day.date > today) continue;
    totalCompleted += day.completed;
    totalScheduled += day.scheduled;
    if (day.completed > 0) activeDays++;
    if (day.scheduled > 0 && day.completed === day.scheduled) perfectDays++;
  }

  return {
    year,
    days,
    summary: {
      totalCompleted,
      totalScheduled,
      activeDays,
      perfectDays,
      completionRate: roundPct(totalCompleted, totalScheduled),
    },
  };
}

export function computeWeeklyAnalytics(
  habits: PlainHabit[],
  recordMap: Map<string, PlainRecord>,
  anchorDate: string,
  today: string,
  firstDayOfWeek: 0 | 1 = 1
) {
  const weekDates = getWeekDates(anchorDate, firstDayOfWeek);
  const prevWeekDates = weekDates.map((d) => addDays(d, -7));

  const dailyPerformance = weekDates.map((d) => {
    const s = computeDaySummary(habits, recordMap, d, today, firstDayOfWeek);
    return {
      ...s,
      dayLabel: WEEKDAY_SHORT[getDayOfWeek(d)],
      fullDayName: WEEKDAY_NAMES[getDayOfWeek(d)],
      isFuture: d > today,
    };
  });

  const habitPerformance = habits
    .map((h) => {
      const c = computeHabitPeriodCounts(h, weekDates, today, recordMap, firstDayOfWeek);
      return {
        habitId: String(h._id),
        name: h.name,
        category: h.category,
        icon: h.icon,
        archived: h.archived,
        ...c,
        completionRate: roundPct(c.completed, c.scheduled),
      };
    })
    .filter((h) => h.scheduled > 0)
    .sort((a, b) => b.completionRate - a.completionRate || b.completed - a.completed);

  const totalScheduled = habitPerformance.reduce((s, h) => s + h.scheduled, 0);
  const totalCompleted = habitPerformance.reduce((s, h) => s + h.completed, 0);
  const totalSkipped = habitPerformance.reduce((s, h) => s + h.skipped, 0);
  const completionRate = roundPct(totalCompleted, totalScheduled);

  // Previous week comparison
  const prevCounts = habits.reduce(
    (acc, h) => {
      const c = computeHabitPeriodCounts(h, prevWeekDates, today, recordMap, firstDayOfWeek);
      acc.scheduled += c.scheduled;
      acc.completed += c.completed;
      return acc;
    },
    { scheduled: 0, completed: 0 }
  );
  const prevCompletionRate = roundPct(prevCounts.completed, prevCounts.scheduled);
  const deltaVsPreviousWeek =
    prevCounts.scheduled > 0
      ? Math.round((completionRate - prevCompletionRate) * 10) / 10
      : null;

  const evaluatedDays = dailyPerformance.filter((d) => !d.isFuture && d.scheduled > 0);
  const bestDay = evaluatedDays.length
    ? evaluatedDays.reduce((best, cur) =>
        cur.percentage > best.percentage ||
        (cur.percentage === best.percentage && cur.completed > best.completed)
          ? cur
          : best
      )
    : null;
  const lowestDay = evaluatedDays.length
    ? evaluatedDays.reduce((low, cur) =>
        cur.percentage < low.percentage ||
        (cur.percentage === low.percentage && cur.completed < low.completed)
          ? cur
          : low
      )
    : null;

  return {
    weekStart: weekDates[0],
    weekEnd: weekDates[6],
    completionRate,
    totalCompleted,
    totalSkipped,
    totalScheduled,
    prevCompletionRate,
    deltaVsPreviousWeek,
    bestDay,
    lowestDay,
    mostConsistentHabit: habitPerformance[0] || null,
    leastConsistentHabit:
      habitPerformance.length > 1 ? habitPerformance[habitPerformance.length - 1] : null,
    dailyPerformance,
    habitPerformance,
  };
}

export function computeMonthlyAnalytics(
  habits: PlainHabit[],
  recordMap: Map<string, PlainRecord>,
  year: number,
  month1Based: number,
  today: string,
  firstDayOfWeek: 0 | 1 = 1
) {
  const monthDates = getMonthDates(year, month1Based);
  const prevYear = month1Based === 1 ? year - 1 : year;
  const prevMonth = month1Based === 1 ? 12 : month1Based - 1;
  const prevMonthDates = getMonthDates(prevYear, prevMonth);

  const dailyPerformance = monthDates.map((d) => {
    const s = computeDaySummary(habits, recordMap, d, today, firstDayOfWeek);
    return {
      ...s,
      dayNumber: Number(d.slice(8, 10)),
      isFuture: d > today,
    };
  });

  const habitPerformance = habits
    .map((h) => {
      const c = computeHabitPeriodCounts(h, monthDates, today, recordMap, firstDayOfWeek);
      return {
        habitId: String(h._id),
        name: h.name,
        category: h.category,
        icon: h.icon,
        archived: h.archived,
        ...c,
        completionRate: roundPct(c.completed, c.scheduled),
      };
    })
    .filter((h) => h.scheduled > 0)
    .sort((a, b) => b.completionRate - a.completionRate || b.completed - a.completed);

  const totalScheduled = habitPerformance.reduce((s, h) => s + h.scheduled, 0);
  const totalCompleted = habitPerformance.reduce((s, h) => s + h.completed, 0);
  const totalSkipped = habitPerformance.reduce((s, h) => s + h.skipped, 0);
  const totalMissed = habitPerformance.reduce((s, h) => s + h.missed, 0);
  const totalPending = habitPerformance.reduce((s, h) => s + h.pending, 0);
  const completionRate = roundPct(totalCompleted, totalScheduled);

  const evaluatedDays = dailyPerformance.filter((d) => !d.isFuture && d.scheduled > 0);
  const averageDailyConsistency = evaluatedDays.length
    ? Math.round(
        (evaluatedDays.reduce((s, d) => s + d.percentage, 0) / evaluatedDays.length) * 10
      ) / 10
    : 0;

  const prevCounts = habits.reduce(
    (acc, h) => {
      const c = computeHabitPeriodCounts(h, prevMonthDates, today, recordMap, firstDayOfWeek);
      acc.scheduled += c.scheduled;
      acc.completed += c.completed;
      return acc;
    },
    { scheduled: 0, completed: 0 }
  );
  const prevCompletionRate = roundPct(prevCounts.completed, prevCounts.scheduled);
  const deltaVsPreviousMonth =
    prevCounts.scheduled > 0
      ? Math.round((completionRate - prevCompletionRate) * 10) / 10
      : null;

  const bestDay = evaluatedDays.length
    ? evaluatedDays.reduce((best, cur) =>
        cur.percentage > best.percentage ||
        (cur.percentage === best.percentage && cur.completed > best.completed)
          ? cur
          : best
      )
    : null;
  const lowestDay = evaluatedDays.length
    ? evaluatedDays.reduce((low, cur) =>
        cur.percentage < low.percentage ||
        (cur.percentage === low.percentage && cur.completed < low.completed)
          ? cur
          : low
      )
    : null;

  const distribution = [
    { name: 'Completed', value: totalCompleted },
    { name: 'Skipped', value: totalSkipped },
    { name: 'Missed', value: totalMissed },
    ...(totalPending > 0 ? [{ name: 'Pending', value: totalPending }] : []),
  ].filter((d) => d.value > 0);

  return {
    year,
    month: month1Based,
    completionRate,
    totalCompleted,
    totalSkipped,
    totalScheduled,
    totalMissed,
    averageDailyConsistency,
    prevCompletionRate,
    deltaVsPreviousMonth,
    bestDay,
    lowestDay,
    mostConsistentHabit: habitPerformance[0] || null,
    leastConsistentHabit:
      habitPerformance.length > 1 ? habitPerformance[habitPerformance.length - 1] : null,
    dailyPerformance,
    habitPerformance,
    distribution,
  };
}

export function computeOverallAnalytics(
  habits: PlainHabit[],
  recordMap: Map<string, PlainRecord>,
  today: string,
  firstDayOfWeek: 0 | 1 = 1
) {
  const activeHabits = habits.filter((h) => !h.archived);
  const archivedHabits = habits.filter((h) => h.archived);

  const habitStats = habits.map((h) => ({
    habit: h,
    stats: computeHabitStats(h, recordMap, today, firstDayOfWeek),
  }));

  const totalCompleted = habitStats.reduce((s, item) => s + item.stats.totalCompleted, 0);
  const totalSkipped = habitStats.reduce((s, item) => s + item.stats.totalSkipped, 0);
  const totalScheduled = habitStats.reduce((s, item) => s + item.stats.totalScheduled, 0);
  const overallCompletionRate = roundPct(totalCompleted, totalScheduled);

  const { currentStreak, longestStreak } = computeOverallStreaks(
    habits,
    recordMap,
    today,
    firstDayOfWeek
  );

  const rankedHabits = habitStats
    .filter((item) => item.stats.totalScheduled >= 1)
    .sort(
      (a, b) =>
        b.stats.completionRate - a.stats.completionRate ||
        b.stats.totalCompleted - a.stats.totalCompleted
    );

  // Weekday performance across all historical dates
  const weekdayBuckets = Array.from({ length: 7 }, (_, i) => ({
    dayIndex: i,
    day: WEEKDAY_SHORT[i],
    fullDay: WEEKDAY_NAMES[i],
    scheduled: 0,
    completed: 0,
    skipped: 0,
    rate: 0,
  }));

  if (habits.length > 0) {
    const earliest = habits.reduce(
      (min, h) => (h.startDate < min ? h.startDate : min),
      habits[0].startDate
    );
    if (earliest <= today) {
      const allDates = enumerateDates(earliest, today);
      for (const d of allDates) {
        const s = computeDaySummary(habits, recordMap, d, today, firstDayOfWeek);
        if (s.scheduled === 0) continue;
        const dow = getDayOfWeek(d);
        weekdayBuckets[dow].scheduled += s.scheduled;
        weekdayBuckets[dow].completed += s.completed;
        weekdayBuckets[dow].skipped += s.skipped;
      }
    }
  }

  for (const b of weekdayBuckets) {
    b.rate = roundPct(b.completed, b.scheduled);
  }

  const activeWeekdays = weekdayBuckets.filter((b) => b.scheduled > 0);
  const bestWeekday = activeWeekdays.length
    ? activeWeekdays.reduce((best, cur) => (cur.rate > best.rate ? cur : best))
    : null;

  // 12-month historical trend ending at today's month
  const todayYear = Number(today.slice(0, 4));
  const todayMonth = Number(today.slice(5, 7));
  const monthlyTrend: Array<{
    key: string;
    label: string;
    completionRate: number;
    completed: number;
    scheduled: number;
    skipped: number;
  }> = [];

  for (let offset = 11; offset >= 0; offset--) {
    let m = todayMonth - offset;
    let y = todayYear;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    const dates = getMonthDates(y, m);
    let sched = 0;
    let comp = 0;
    let skip = 0;
    for (const h of habits) {
      const c = computeHabitPeriodCounts(h, dates, today, recordMap, firstDayOfWeek);
      sched += c.scheduled;
      comp += c.completed;
      skip += c.skipped;
    }
    monthlyTrend.push({
      key: `${y}-${String(m).padStart(2, '0')}`,
      label: `${MONTH_SHORT[m - 1]} ${String(y).slice(2)}`,
      completionRate: roundPct(comp, sched),
      completed: comp,
      scheduled: sched,
      skipped: skip,
    });
  }

  // Generate automated pattern insights ONLY from real, sufficient data
  const insights: Array<{ id: string; title: string; detail: string; metric?: string }> = [];

  if (activeWeekdays.length >= 3 && totalScheduled >= 5 && bestWeekday && bestWeekday.completed > 0) {
    insights.push({
      id: 'best-weekday',
      title: `Your consistency peaks on ${bestWeekday.fullDay}s.`,
      detail: `You complete ${bestWeekday.rate}% of scheduled habits on ${bestWeekday.fullDay}s (${bestWeekday.completed}/${bestWeekday.scheduled} occurrences).`,
      metric: `${bestWeekday.rate}%`,
    });
  }

  // Weekday vs weekend comparison
  const weekdayTotals = weekdayBuckets
    .filter((b) => b.dayIndex >= 1 && b.dayIndex <= 5)
    .reduce((a, b) => ({ c: a.c + b.completed, s: a.s + b.scheduled }), { c: 0, s: 0 });
  const weekendTotals = weekdayBuckets
    .filter((b) => b.dayIndex === 0 || b.dayIndex === 6)
    .reduce((a, b) => ({ c: a.c + b.completed, s: a.s + b.scheduled }), { c: 0, s: 0 });

  if (weekdayTotals.s >= 5 && weekendTotals.s >= 2) {
    const wdRate = roundPct(weekdayTotals.c, weekdayTotals.s);
    const weRate = roundPct(weekendTotals.c, weekendTotals.s);
    const diff = Math.round(Math.abs(wdRate - weRate) * 10) / 10;
    if (diff >= 5) {
      insights.push({
        id: 'weekday-vs-weekend',
        title:
          weRate > wdRate
            ? 'You tend to complete more habits during weekends.'
            : 'Your weekday routine is stronger than your weekends.',
        detail: `Weekday consistency is ${wdRate}% compared to ${weRate}% on weekends (${diff}% gap).`,
        metric: `${weRate > wdRate ? '+' : '-'}${diff}%`,
      });
    }
  }

  // Current month vs previous month insight
  const curMonthStats = computeMonthlyAnalytics(
    habits,
    recordMap,
    todayYear,
    todayMonth,
    today,
    firstDayOfWeek
  );
  if (curMonthStats.mostConsistentHabit && curMonthStats.mostConsistentHabit.scheduled >= 3) {
    insights.push({
      id: 'top-habit-month',
      title: `${curMonthStats.mostConsistentHabit.name} is your most consistent habit this month.`,
      detail: `Completed ${curMonthStats.mostConsistentHabit.completed} of ${curMonthStats.mostConsistentHabit.scheduled} scheduled sessions (${curMonthStats.mostConsistentHabit.completionRate}%).`,
      metric: `${curMonthStats.mostConsistentHabit.completionRate}%`,
    });
  }

  if (curMonthStats.deltaVsPreviousMonth !== null && curMonthStats.totalScheduled >= 3) {
    const delta = curMonthStats.deltaVsPreviousMonth;
    if (Math.abs(delta) >= 2) {
      insights.push({
        id: 'month-over-month',
        title:
          delta > 0
            ? 'Your completion rate improved compared with last month.'
            : 'Your completion rate dipped slightly compared with last month.',
        detail: `This month is at ${curMonthStats.completionRate}% versus ${curMonthStats.prevCompletionRate}% last month.`,
        metric: `${delta > 0 ? '+' : ''}${delta}%`,
      });
    }
  }

  if (longestStreak >= 3) {
    insights.push({
      id: 'streak-momentum',
      title:
        currentStreak === longestStreak && currentStreak > 0
          ? `You are matching your longest streak right now (${currentStreak} days).`
          : `Your strongest consistency run lasted ${longestStreak} consecutive scheduled days.`,
      detail:
        currentStreak > 0
          ? `Current active streak is ${currentStreak} day${currentStreak === 1 ? '' : 's'}.`
          : 'Complete at least half of today’s scheduled habits to start a new streak.',
      metric: `${longestStreak}d`,
    });
  }

  const heatmap = computeYearlyHeatmap(habits, recordMap, todayYear, today, firstDayOfWeek);

  return {
    totalHabitsCreated: habits.length,
    activeHabitsCount: activeHabits.length,
    archivedHabitsCount: archivedHabits.length,
    totalCompleted,
    totalSkipped,
    totalScheduled,
    overallCompletionRate,
    currentStreak,
    longestStreak,
    streakCriteriaExplanation: STREAK_CRITERIA_EXPLANATION,
    mostConsistentHabit: rankedHabits[0]
      ? {
          habitId: String(rankedHabits[0].habit._id),
          name: rankedHabits[0].habit.name,
          category: rankedHabits[0].habit.category,
          completionRate: rankedHabits[0].stats.completionRate,
          totalCompleted: rankedHabits[0].stats.totalCompleted,
          currentStreak: rankedHabits[0].stats.currentStreak,
        }
      : null,
    leastConsistentHabit:
      rankedHabits.length > 1
        ? {
            habitId: String(rankedHabits[rankedHabits.length - 1].habit._id),
            name: rankedHabits[rankedHabits.length - 1].habit.name,
            category: rankedHabits[rankedHabits.length - 1].habit.category,
            completionRate: rankedHabits[rankedHabits.length - 1].stats.completionRate,
            totalCompleted: rankedHabits[rankedHabits.length - 1].stats.totalCompleted,
            currentStreak: rankedHabits[rankedHabits.length - 1].stats.currentStreak,
          }
        : null,
    bestWeekday,
    weekdayPerformance: weekdayBuckets,
    monthlyTrend,
    insights,
    heatmap,
  };
}

export function serializeHabit(habit: IHabit | PlainHabit, stats?: HabitComputedStats) {
  return {
    id: String(habit._id),
    name: habit.name,
    description: habit.description,
    category: habit.category,
    icon: habit.icon,
    frequencyType: habit.frequencyType,
    scheduledDays: habit.scheduledDays,
    daysPerWeek: habit.daysPerWeek,
    targetType: habit.targetType,
    targetValue: habit.targetValue,
    targetUnit: habit.targetUnit,
    startDate: habit.startDate,
    reminderTime: habit.reminderTime,
    notes: habit.notes,
    archived: habit.archived,
    archivedAt: habit.archivedAt,
    order: habit.order,
    scheduleHistory: habit.scheduleHistory || [],
    ...(stats ? { stats } : {}),
  };
}

export function serializeRecord(rec: IHabitRecord | PlainRecord) {
  return {
    id: rec._id ? String(rec._id) : undefined,
    habitId: String(rec.habitId),
    date: rec.date,
    status: rec.status,
    progress: rec.progress,
    targetSnapshot: rec.targetSnapshot ?? 1,
    note: rec.note ?? '',
  };
}
