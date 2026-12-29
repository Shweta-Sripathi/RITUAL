import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  RotateCcw,
  Search,
  SkipForward,
} from 'lucide-react';
import { analyticsApi, habitsApi, recordsApi } from '../services/api';
import {
  CellState,
  DefaultTrackerView,
  Habit,
  HabitRecord,
  HeatmapData,
} from '../types/ritual';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  addDays,
  formatDisplayDate,
  getDayOfWeek,
  getLocalTodayStr,
  getMonthDates,
  getWeekDates,
  MONTH_NAMES,
  MONTH_SHORT,
  WEEKDAY_SHORT,
} from '../utils/dates';
import { getHabitIcon, PREDEFINED_CATEGORIES } from '../utils/habitIcons';
import { ContributionHeatmap } from '../components/tracker/ContributionHeatmap';
import { DailyActivityDrawer } from '../components/tracker/DailyActivityDrawer';
import { HabitFormModal } from '../components/habits/HabitFormModal';
import { Skeleton } from '../components/common/LoadingStates';

function resolveHabitCellState(
  habit: Habit,
  dateStr: string,
  today: string,
  recordMap: Map<string, HabitRecord>,
  firstDayOfWeek: 0 | 1
): CellState {
  if (dateStr < habit.startDate) return 'not_scheduled';
  if (habit.archived && habit.archivedAt && dateStr > habit.archivedAt) return 'not_scheduled';

  const history = habit.scheduleHistory || [];
  let snap = {
    frequencyType: habit.frequencyType,
    scheduledDays: habit.scheduledDays,
    daysPerWeek: habit.daysPerWeek,
  };
  if (history.length > 0) {
    const sorted = [...history].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
    let chosen = sorted[0];
    for (const s of sorted) {
      if (s.effectiveFrom <= dateStr) chosen = s;
      else break;
    }
    snap = chosen;
  }

  const rec = recordMap.get(`${habit.id}|${dateStr}`);
  let scheduled = true;
  if (snap.frequencyType === 'weekdays') {
    scheduled = (snap.scheduledDays || []).includes(getDayOfWeek(dateStr));
  } else if (snap.frequencyType === 'custom_weekly') {
    if (!(rec && (rec.status === 'completed' || rec.status === 'skipped'))) {
      const wkDates = getWeekDates(dateStr, firstDayOfWeek);
      let done = 0;
      for (const wd of wkDates) {
        if (recordMap.get(`${habit.id}|${wd}`)?.status === 'completed') done++;
      }
      if (done >= snap.daysPerWeek) scheduled = false;
    }
  }

  if (!scheduled) return 'not_scheduled';
  if (rec?.status === 'completed') return 'completed';
  if (rec?.status === 'skipped') return 'skipped';
  if (dateStr < today) return 'missed';
  return 'pending';
}

export function TrackerPage() {
  const { preferences, dataVersion, bumpDataVersion } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const today = getLocalTodayStr();
  const currentYear = Number(today.slice(0, 4));
  const currentMonth = Number(today.slice(5, 7));

  const [view, setView] = useState<DefaultTrackerView>(preferences.defaultTrackerView || 'matrix');
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(currentMonth);
  const [weekAnchor, setWeekAnchor] = useState(today);

  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [search, setSearch] = useState('');
  const [clickMode, setClickMode] = useState<'complete' | 'skip'>('complete');

  const [heatmapData, setHeatmapData] = useState<HeatmapData | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [records, setRecords] = useState<HabitRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyCell, setBusyCell] = useState<string | null>(null);

  const [selectedDate, setSelectedDate] = useState<string | null>(searchParams.get('date'));
  const [formOpen, setFormOpen] = useState(false);

  // Sync URL ?date= parameter
  useEffect(() => {
    const paramDate = searchParams.get('date');
    if (paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate)) {
      setSelectedDate(paramDate);
      setYear(Number(paramDate.slice(0, 4)));
    }
  }, [searchParams]);

  // Determine date range needed for Matrix / Weekly
  const monthDates = useMemo(() => getMonthDates(year, month), [year, month]);
  const weekDates = useMemo(
    () => getWeekDates(weekAnchor, preferences.firstDayOfWeek),
    [weekAnchor, preferences.firstDayOfWeek]
  );

  // Load heatmap data when year or dataVersion changes
  useEffect(() => {
    let active = true;
    analyticsApi
      .heatmap(year)
      .then((res) => {
        if (active) setHeatmapData(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [year, dataVersion]);

  // Load habits + records for matrix/weekly window (with 7-day padding for custom_weekly calculations)
  useEffect(() => {
    let active = true;
    const rangeStart =
      view === 'weekly'
        ? addDays(weekDates[0], -7)
        : addDays(monthDates[0], -7);
    const rangeEnd =
      view === 'weekly'
        ? addDays(weekDates[6], 7)
        : addDays(monthDates[monthDates.length - 1], 7);

    Promise.all([
      habitsApi.list({ status: 'all' }),
      recordsApi.list({ start: rangeStart, end: rangeEnd }),
    ])
      .then(([hRes, rRes]) => {
        if (!active) return;
        setHabits(hRes.habits);
        setRecords(rRes.records);
      })
      .catch((err) => {
        if (active) toast(err instanceof Error ? err.message : 'Unable to load tracker.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [view, monthDates, weekDates, dataVersion, toast]);

  const recordMap = useMemo(() => {
    const map = new Map<string, HabitRecord>();
    for (const r of records) {
      map.set(`${r.habitId}|${r.date}`, r);
    }
    return map;
  }, [records]);

  const categories = useMemo(() => {
    const set = new Set<string>([
      ...PREDEFINED_CATEGORIES,
      ...(preferences.customCategories || []),
      ...habits.map((h) => h.category),
    ]);
    return ['All', ...Array.from(set)];
  }, [habits, preferences.customCategories]);

  const filteredHabits = useMemo(() => {
    return habits.filter((h) => {
      if (statusFilter === 'active' && h.archived) return false;
      if (statusFilter === 'archived' && !h.archived) return false;
      if (categoryFilter !== 'All' && h.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (!h.name.toLowerCase().includes(q) && !h.category.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [habits, statusFilter, categoryFilter, search]);

  const handleCellAction = async (
    habit: Habit,
    dateStr: string,
    state: CellState,
    action: 'complete' | 'skip'
  ) => {
    if (dateStr > today) {
      toast('Cannot log completions for future dates.', 'default');
      return;
    }
    if (state === 'not_scheduled' && !recordMap.has(`${habit.id}|${dateStr}`)) return;

    const key = `${habit.id}|${dateStr}`;
    setBusyCell(key);

    let nextStatus: 'completed' | 'skipped' | 'pending';
    if (action === 'skip') {
      nextStatus = state === 'skipped' ? 'pending' : 'skipped';
    } else {
      nextStatus = state === 'completed' ? 'pending' : 'completed';
    }

    try {
      await recordsApi.upsert({
        habitId: habit.id,
        date: dateStr,
        status: nextStatus,
        progress: nextStatus === 'completed' ? habit.targetValue : 0,
      });
      bumpDataVersion();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to update record.', 'error');
    } finally {
      setBusyCell(null);
    }
  };

  const navigateMonth = (delta: number) => {
    let nextM = month + delta;
    let nextY = year;
    if (nextM < 1) {
      nextM = 12;
      nextY -= 1;
    } else if (nextM > 12) {
      nextM = 1;
      nextY += 1;
    }
    setMonth(nextM);
    setYear(nextY);
  };

  // Weekly column summaries
  const weeklySummaries = useMemo(() => {
    return weekDates.map((d) => {
      let scheduled = 0;
      let completed = 0;
      let skipped = 0;
      for (const h of filteredHabits) {
        const st = resolveHabitCellState(h, d, today, recordMap, preferences.firstDayOfWeek);
        if (st === 'not_scheduled') continue;
        scheduled++;
        if (st === 'completed') completed++;
        if (st === 'skipped') skipped++;
      }
      const pct = scheduled > 0 && d <= today ? Math.round((completed / scheduled) * 100) : 0;
      return { date: d, scheduled, completed, skipped, pct };
    });
  }, [weekDates, filteredHabits, today, recordMap, preferences.firstDayOfWeek]);

  const weeklyTotals = useMemo(() => {
    const pastOrToday = weeklySummaries.filter((s) => s.date <= today);
    const scheduled = pastOrToday.reduce((a, b) => a + b.scheduled, 0);
    const completed = pastOrToday.reduce((a, b) => a + b.completed, 0);
    const skipped = pastOrToday.reduce((a, b) => a + b.skipped, 0);
    return {
      scheduled,
      completed,
      skipped,
      pct: scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0,
    };
  }, [weeklySummaries, today]);

  const yearOptions = useMemo(() => {
    const list: number[] = [];
    for (let y = currentYear + 1; y >= currentYear - 5; y--) list.push(y);
    return list;
  }, [currentYear]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="ritual-label">Consistency Matrix</p>
          <h1 className="mt-1 font-display text-[28px] font-semibold tracking-[-0.025em]">
            Tracker
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            Inspect your annual cadence, log daily completions, and track every scheduled ritual.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* View Switcher */}
          <div className="inline-flex rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-0.5">
            {(
              [
                { id: 'heatmap', label: 'Yearly' },
                { id: 'matrix', label: 'Monthly' },
                { id: 'weekly', label: 'Weekly' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={`rounded-md px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                  view === tab.id
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="ritual-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Habit</span>
          </button>
        </div>
      </div>

      {/* Always show Yearly Contribution Heatmap when in 'heatmap' view OR compactly above matrix */}
      <ContributionHeatmap
        data={heatmapData}
        year={year}
        onYearChange={setYear}
        onSelectDate={(d) => setSelectedDate(d)}
        compactHeader={view !== 'heatmap'}
      />

      {/* Shared Filters for Matrix & Weekly */}
      {view !== 'heatmap' && (
        <div className="ritual-card space-y-3 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Period navigation */}
            {view === 'matrix' ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigateMonth(-1)}
                  className="ritual-btn-secondary flex h-8 w-8 items-center justify-center"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <select
                  aria-label="Select month"
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="ritual-input h-8 px-2.5 text-[13px] font-medium"
                >
                  {MONTH_NAMES.map((name, idx) => (
                    <option key={name} value={idx + 1}>
                      {name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Select year"
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="ritual-input h-8 px-2.5 text-[13px] font-medium tabular-nums"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => navigateMonth(1)}
                  className="ritual-btn-secondary flex h-8 w-8 items-center justify-center"
                  aria-label="Next month"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setYear(currentYear);
                    setMonth(currentMonth);
                  }}
                  className="ritual-btn-secondary inline-flex h-8 items-center gap-1 px-2.5 text-[12px]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>This month</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWeekAnchor(addDays(weekAnchor, -7))}
                  className="ritual-btn-secondary flex h-8 w-8 items-center justify-center"
                  aria-label="Previous week"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-2 font-display text-[14px] font-semibold tabular-nums">
                  {formatDisplayDate(weekDates[0], preferences.dateFormat)} &mdash;{' '}
                  {formatDisplayDate(weekDates[6], preferences.dateFormat)}
                </span>
                <button
                  type="button"
                  onClick={() => setWeekAnchor(addDays(weekAnchor, 7))}
                  className="ritual-btn-secondary flex h-8 w-8 items-center justify-center"
                  aria-label="Next week"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setWeekAnchor(today)}
                  className="ritual-btn-secondary inline-flex h-8 items-center gap-1 px-2.5 text-[12px]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>This week</span>
                </button>
              </div>
            )}

            {/* Right controls: Click mode + Search + Status */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-0.5 text-[12px]">
                <button
                  type="button"
                  onClick={() => setClickMode('complete')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                    clickMode === 'complete'
                      ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <Check className="h-3 w-3" />
                  <span>Complete</span>
                </button>
                <button
                  type="button"
                  onClick={() => setClickMode('skip')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                    clickMode === 'skip'
                      ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <SkipForward className="h-3 w-3" />
                  <span>Skip</span>
                </button>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter habits..."
                  className="ritual-input h-8 w-40 pl-8 pr-2.5 text-[12.5px]"
                />
              </div>

              <select
                aria-label="Category filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="ritual-input h-8 px-2.5 text-[12.5px]"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c === 'All' ? 'All categories' : c}
                  </option>
                ))}
              </select>

              <select
                aria-label="Status filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'active' | 'archived' | 'all')}
                className="ritual-input h-8 px-2.5 text-[12.5px]"
              >
                <option value="active">Active</option>
                <option value="archived">Archived</option>
                <option value="all">All habits</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-color)] pt-2.5 text-[11.5px] text-[var(--text-muted)]">
            <span>
              Click any cell to {clickMode === 'complete' ? 'complete / undo' : 'mark / unmark skipped'}. Right-click always toggles skipped.
            </span>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] bg-[var(--state-completed)] text-[var(--state-completed-text)]">
                  <Check className="h-2.5 w-2.5" strokeWidth={3} />
                </span>
                Completed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] bg-[var(--state-skipped-bg)] text-[var(--text-secondary)]">
                  <Minus className="h-2.5 w-2.5" />
                </span>
                Skipped
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3.5 w-3.5 rounded-[3px] border border-[var(--border-strong)]" />
                Pending / Missed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--border-strong)]" />
                Not scheduled
              </span>
            </div>
          </div>
        </div>
      )}

      {/* MONTHLY HABIT MATRIX */}
      {view === 'matrix' && (
        <div className="ritual-card overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filteredHabits.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="font-display text-[15px] font-semibold">No habits to display</p>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                Add a habit or adjust your filters to track your monthly matrix.
              </p>
            </div>
          ) : (
            <div className="max-h-[600px] overflow-auto">
              <table className="w-full border-collapse text-left">
                <thead className="sticky top-0 z-20 bg-[var(--bg-secondary)]">
                  <tr className="border-b border-[var(--border-color)]">
                    <th className="sticky left-0 z-30 min-w-[190px] border-r border-[var(--border-color)] bg-[var(--bg-secondary)] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                      Habit ({MONTH_SHORT[month - 1]} {year})
                    </th>
                    {monthDates.map((d) => {
                      const dayNum = Number(d.slice(8, 10));
                      const dow = WEEKDAY_SHORT[getDayOfWeek(d)].slice(0, 1);
                      const isToday = d === today;
                      return (
                        <th
                          key={d}
                          className={`min-w-[34px] px-1 py-2 text-center ${
                            isToday ? 'bg-[var(--bg-hover)]' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedDate(d)}
                            className="mx-auto flex flex-col items-center rounded px-1 py-0.5 hover:bg-[var(--bg-hover)]"
                            title={`Inspect ${formatDisplayDate(d, preferences.dateFormat)}`}
                          >
                            <span className="text-[9.5px] font-medium text-[var(--text-muted)]">
                              {dow}
                            </span>
                            <span
                              className={`mt-0.5 text-[11.5px] tabular-nums ${
                                isToday
                                  ? 'font-bold text-[var(--text-primary)]'
                                  : 'font-medium text-[var(--text-secondary)]'
                              }`}
                            >
                              {dayNum}
                            </span>
                          </button>
                        </th>
                      );
                    })}
                    <th className="min-w-[66px] border-l border-[var(--border-color)] bg-[var(--bg-secondary)] px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                      Rate
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {filteredHabits.map((habit) => {
                    const Icon = getHabitIcon(habit.icon);
                    let mSched = 0;
                    let mComp = 0;
                    const states = monthDates.map((d) => {
                      const st = resolveHabitCellState(
                        habit,
                        d,
                        today,
                        recordMap,
                        preferences.firstDayOfWeek
                      );
                      if (d <= today && st !== 'not_scheduled') {
                        mSched++;
                        if (st === 'completed') mComp++;
                      }
                      return { date: d, state: st };
                    });
                    const mRate = mSched > 0 ? Math.round((mComp / mSched) * 100) : 0;

                    return (
                      <tr key={habit.id} className="group hover:bg-[var(--bg-subtle)]">
                        <td className="sticky left-0 z-10 border-r border-[var(--border-color)] bg-[var(--bg-card)] px-4 py-2.5 group-hover:bg-[var(--bg-subtle)]">
                          <div className="flex items-center gap-2.5">
                            <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
                            <div className="min-w-0">
                              <p className="truncate text-[13px] font-medium max-w-[140px]">
                                {habit.name}
                              </p>
                              <p className="text-[10.5px] text-[var(--text-muted)]">
                                {habit.category}
                              </p>
                            </div>
                          </div>
                        </td>
                        {states.map(({ date, state }) => {
                          const isFuture = date > today;
                          const isBusy = busyCell === `${habit.id}|${date}`;
                          const rec = recordMap.get(`${habit.id}|${date}`);

                          return (
                            <td
                              key={date}
                              className={`px-1 py-2 text-center ${
                                date === today ? 'bg-[var(--bg-secondary)]/60' : ''
                              }`}
                            >
                              {state === 'not_scheduled' ? (
                                <span
                                  className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--border-color)]"
                                  title={`${habit.name} · ${date} · Not scheduled`}
                                />
                              ) : (
                                <button
                                  type="button"
                                  disabled={isFuture || isBusy}
                                  onClick={() => handleCellAction(habit, date, state, clickMode)}
                                  onContextMenu={(e) => {
                                    e.preventDefault();
                                    void handleCellAction(habit, date, state, 'skip');
                                  }}
                                  title={`${habit.name} · ${formatDisplayDate(
                                    date,
                                    preferences.dateFormat
                                  )} · ${state}${
                                    rec && habit.targetType !== 'binary'
                                      ? ` (${rec.progress}/${habit.targetValue} ${habit.targetUnit})`
                                      : ''
                                  }`}
                                  aria-label={`${habit.name} on ${date}: ${state}`}
                                  className={`mx-auto flex h-6 w-6 items-center justify-center rounded-[5px] border transition-all ${
                                    state === 'completed'
                                      ? 'border-[var(--state-completed)] bg-[var(--state-completed)] text-[var(--state-completed-text)]'
                                      : state === 'skipped'
                                      ? 'border-[var(--border-strong)] bg-[var(--state-skipped-bg)] text-[var(--text-secondary)]'
                                      : state === 'missed'
                                      ? 'border-dashed border-[var(--border-strong)] bg-transparent text-transparent hover:border-[var(--accent-primary)]'
                                      : 'border-[var(--border-color)] bg-[var(--bg-main)] hover:border-[var(--accent-primary)]'
                                  } ${isFuture ? 'cursor-not-allowed opacity-30' : 'hover:scale-105'} ${
                                    isBusy ? 'opacity-50' : ''
                                  }`}
                                >
                                  {state === 'completed' && (
                                    <Check className="h-3.5 w-3.5" strokeWidth={2.75} />
                                  )}
                                  {state === 'skipped' && <Minus className="h-3 w-3" />}
                                </button>
                              )}
                            </td>
                          );
                        })}
                        <td className="border-l border-[var(--border-color)] px-3 py-2 text-right font-display text-[12.5px] font-semibold tabular-nums text-[var(--text-secondary)]">
                          {mSched > 0 ? `${mRate}%` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* FOCUSED WEEKLY TRACKER */}
      {view === 'weekly' && (
        <div className="space-y-4">
          {/* Weekly Progress Summary Bar */}
          <div className="ritual-card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="ritual-label">Weekly Progress Summary</p>
              <p className="mt-1 font-display text-[24px] font-bold tabular-nums">
                {weeklyTotals.pct}%
                <span className="ml-2 text-[13px] font-normal text-[var(--text-secondary)]">
                  {weeklyTotals.completed} of {weeklyTotals.scheduled} scheduled completed
                  {weeklyTotals.skipped > 0 ? ` · ${weeklyTotals.skipped} skipped` : ''}
                </span>
              </p>
            </div>
            <div className="w-full sm:w-56">
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-hover)]">
                <div
                  className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-300"
                  style={{ width: `${weeklyTotals.pct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="ritual-card overflow-hidden">
            {filteredHabits.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <p className="font-display text-[15px] font-semibold">No habits scheduled</p>
                <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                  Create a habit to start tracking your week.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left">
                  <thead className="border-b border-[var(--border-color)] bg-[var(--bg-secondary)]">
                    <tr>
                      <th className="min-w-[210px] px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                        Habit
                      </th>
                      {weeklySummaries.map((col) => {
                        const isToday = col.date === today;
                        return (
                          <th
                            key={col.date}
                            className={`px-2 py-3 text-center ${
                              isToday ? 'bg-[var(--bg-hover)]' : ''
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedDate(col.date)}
                              className="mx-auto flex flex-col items-center rounded px-2 py-0.5 hover:bg-[var(--bg-hover)]"
                            >
                              <span className="text-[11px] font-semibold uppercase text-[var(--text-secondary)]">
                                {WEEKDAY_SHORT[getDayOfWeek(col.date)]}
                              </span>
                              <span
                                className={`mt-0.5 font-display text-[14px] tabular-nums ${
                                  isToday ? 'font-bold text-[var(--text-primary)]' : ''
                                }`}
                              >
                                {Number(col.date.slice(8, 10))}
                              </span>
                              <span className="mt-1 text-[10.5px] text-[var(--text-muted)] tabular-nums">
                                {col.date > today ? '—' : `${col.pct}%`}
                              </span>
                            </button>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-color)]">
                    {filteredHabits.map((habit) => {
                      const Icon = getHabitIcon(habit.icon);
                      return (
                        <tr key={habit.id} className="hover:bg-[var(--bg-subtle)]">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)]">
                                <Icon className="h-4 w-4 text-[var(--text-secondary)]" />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-[13.5px] font-medium">{habit.name}</p>
                                <p className="text-[11.5px] text-[var(--text-muted)]">
                                  {habit.category}
                                  {habit.targetType !== 'binary'
                                    ? ` · ${habit.targetValue} ${habit.targetUnit}`
                                    : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          {weekDates.map((d) => {
                            const state = resolveHabitCellState(
                              habit,
                              d,
                              today,
                              recordMap,
                              preferences.firstDayOfWeek
                            );
                            const isFuture = d > today;
                            const isBusy = busyCell === `${habit.id}|${d}`;

                            return (
                              <td
                                key={d}
                                className={`px-2 py-3 text-center ${
                                  d === today ? 'bg-[var(--bg-secondary)]/55' : ''
                                }`}
                              >
                                {state === 'not_scheduled' ? (
                                  <span className="text-[11px] text-[var(--text-muted)]">&middot;</span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isFuture || isBusy}
                                    onClick={() => handleCellAction(habit, d, state, clickMode)}
                                    onContextMenu={(e) => {
                                      e.preventDefault();
                                      void handleCellAction(habit, d, state, 'skip');
                                    }}
                                    aria-label={`${habit.name} on ${d}: ${state}`}
                                    className={`mx-auto flex h-9 w-9 items-center justify-center rounded-lg border transition-all ${
                                      state === 'completed'
                                        ? 'border-[var(--state-completed)] bg-[var(--state-completed)] text-[var(--state-completed-text)]'
                                        : state === 'skipped'
                                        ? 'border-[var(--border-strong)] bg-[var(--state-skipped-bg)] text-[var(--text-secondary)]'
                                        : state === 'missed'
                                        ? 'border-dashed border-[var(--border-strong)] hover:border-[var(--accent-primary)]'
                                        : 'border-[var(--border-color)] bg-[var(--bg-main)] hover:border-[var(--accent-primary)]'
                                    } ${isFuture ? 'cursor-not-allowed opacity-30' : 'hover:scale-105'}`}
                                  >
                                    {state === 'completed' && (
                                      <Check className="h-4 w-4" strokeWidth={2.5} />
                                    )}
                                    {state === 'skipped' && <Minus className="h-4 w-4" />}
                                  </button>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <DailyActivityDrawer
        date={selectedDate}
        onClose={() => {
          setSelectedDate(null);
          if (searchParams.has('date')) {
            searchParams.delete('date');
            setSearchParams(searchParams, { replace: true });
          }
        }}
      />

      <HabitFormModal open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  );
}
