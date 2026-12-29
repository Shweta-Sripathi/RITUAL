import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Check,
  Flame,
  Info,
  MessageSquare,
  Minus,
  Plus,
  SkipForward,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { analyticsApi, habitsApi, recordsApi } from '../services/api';
import { DayHabitItem, DaySummary, Habit, OverviewData } from '../types/ritual';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  formatDisplayDate,
  formatFullDateLong,
  formatTargetLabel,
  getDynamicGreeting,
  getLocalTodayStr,
} from '../utils/dates';
import { getHabitIcon } from '../utils/habitIcons';
import { Skeleton } from '../components/common/LoadingStates';
import { HabitFormModal } from '../components/habits/HabitFormModal';
import { HabitDetailModal } from '../components/habits/HabitDetailModal';
import { DeleteConfirmModal } from '../components/habits/DeleteConfirmModal';

export function OverviewPage() {
  const { user, preferences, dataVersion, bumpDataVersion } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyHabitId, setBusyHabitId] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [detailHabitId, setDetailHabitId] = useState<string | null>(null);
  const [deletingHabit, setDeletingHabit] = useState<Habit | null>(null);

  const [noteOpenId, setNoteOpenId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [showStreakInfo, setShowStreakInfo] = useState(false);
  const [hoveredPreview, setHoveredPreview] = useState<DaySummary | null>(null);

  const today = getLocalTodayStr();
  const { greeting, subtitle } = getDynamicGreeting();

  useEffect(() => {
    let active = true;
    analyticsApi
      .overview()
      .then((res) => {
        if (!active) return;
        setData(res);
        setError('');
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dataVersion]);

  const handleToggleComplete = async (item: DayHabitItem) => {
    const { habit, state } = item;
    setBusyHabitId(habit.id);
    try {
      if (state === 'completed') {
        await recordsApi.upsert({
          habitId: habit.id,
          date: today,
          status: 'pending',
          progress: 0,
        });
      } else {
        await recordsApi.upsert({
          habitId: habit.id,
          date: today,
          status: 'completed',
          progress: item.snapshot?.targetValue ?? habit.targetValue,
        });
      }
      bumpDataVersion();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setBusyHabitId(null);
    }
  };

  const handleToggleSkip = async (item: DayHabitItem) => {
    const { habit, state } = item;
    setBusyHabitId(habit.id);
    try {
      await recordsApi.upsert({
        habitId: habit.id,
        date: today,
        status: state === 'skipped' ? 'pending' : 'skipped',
        progress: 0,
      });
      bumpDataVersion();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setBusyHabitId(null);
    }
  };

  const handleProgressDelta = async (item: DayHabitItem, delta: number) => {
    const target = item.snapshot?.targetValue ?? item.habit.targetValue;
    const step = target >= 1000 ? 500 : target >= 60 ? 10 : target >= 10 ? 1 : 0.5;
    const current = item.record?.progress ?? 0;
    const next = Math.max(0, Math.round((current + delta * step) * 10) / 10);
    setBusyHabitId(item.habit.id);
    try {
      await recordsApi.upsert({
        habitId: item.habit.id,
        date: today,
        status: next >= target ? 'completed' : 'pending',
        progress: next,
      });
      bumpDataVersion();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update progress.', 'error');
    } finally {
      setBusyHabitId(null);
    }
  };

  const handleSaveNote = async (item: DayHabitItem) => {
    setBusyHabitId(item.habit.id);
    try {
      await recordsApi.upsert({
        habitId: item.habit.id,
        date: today,
        status: item.record?.status ?? 'pending',
        progress: item.record?.progress ?? 0,
        note: noteDraft,
      });
      setNoteOpenId(null);
      toast('Note saved.', 'success');
      bumpDataVersion();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save note.', 'error');
    } finally {
      setBusyHabitId(null);
    }
  };

  const handleArchiveToggle = async (habit: Habit) => {
    try {
      if (habit.archived) {
        await habitsApi.restore(habit.id);
        toast(`Restored "${habit.name}".`, 'success');
      } else {
        await habitsApi.archive(habit.id);
        toast(`Archived "${habit.name}". Historical records preserved.`, 'success');
      }
      bumpDataVersion();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16 w-2/3" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Skeleton className="h-80 lg:col-span-2" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="ritual-card p-8 text-center">
        <p className="text-[14px] text-[var(--text-secondary)]">
          {error || 'Unable to load your overview right now.'}
        </p>
        <button
          type="button"
          onClick={() => bumpDataVersion()}
          className="ritual-btn-secondary mt-4 px-4 py-2 text-[13px]"
        >
          Retry
        </button>
      </div>
    );
  }

  const { stats, dailyProgress, todaysHabits, weeklySnapshot, heatmapPreview } = data;
  const pct = dailyProgress.percentage;
  const circumference = 2 * Math.PI * 44;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="ritual-label">{formatFullDateLong(today)}</p>
          <h1 className="mt-1 font-display text-[28px] font-semibold tracking-[-0.025em] sm:text-[32px]">
            {greeting}
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setEditingHabit(null);
              setFormOpen(true);
            }}
            className="ritual-btn-primary inline-flex items-center gap-2 px-4 py-2 text-[13.5px]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Habit</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="hidden items-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-2 text-[13px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] sm:inline-flex"
            title="Profile & Settings"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[10px] font-semibold text-[var(--accent-contrast)]">
              {(user?.name || 'R').charAt(0).toUpperCase()}
            </span>
            <span className="max-w-[110px] truncate">{user?.name}</span>
          </button>
        </div>
      </div>

      {/* Four Key Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="ritual-card p-5">
          <p className="ritual-label">Active Habits</p>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="font-display text-[32px] font-bold leading-none tracking-[-0.03em] tabular-nums">
              {stats.activeHabits}
            </span>
            <span className="text-[12px] text-[var(--text-muted)]">
              {stats.archivedHabits} archived
            </span>
          </div>
          <p className="mt-2.5 text-[12px] text-[var(--text-secondary)]">
            {dailyProgress.scheduled} scheduled for today
          </p>
        </div>

        <div className="ritual-card p-5">
          <p className="ritual-label">Today&apos;s Completion</p>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="font-display text-[32px] font-bold leading-none tracking-[-0.03em] tabular-nums">
              {stats.todayCompletion}%
            </span>
            {stats.todayDeltaVsYesterday !== null && (
              <span className="inline-flex items-center gap-0.5 text-[12px] text-[var(--text-secondary)] tabular-nums">
                {stats.todayDeltaVsYesterday >= 0 ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5" />
                )}
                {stats.todayDeltaVsYesterday > 0 ? '+' : ''}
                {stats.todayDeltaVsYesterday}%
              </span>
            )}
          </div>
          <p className="mt-2.5 text-[12px] text-[var(--text-secondary)]">
            {dailyProgress.completed} of {dailyProgress.scheduled} completed today
          </p>
        </div>

        <div className="ritual-card relative p-5">
          <div className="flex items-center justify-between">
            <p className="ritual-label">Current Streak</p>
            <button
              type="button"
              onClick={() => setShowStreakInfo((s) => !s)}
              className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              aria-label="Streak calculation criteria"
              title={stats.streakCriteriaExplanation}
            >
              <Info className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="font-display text-[32px] font-bold leading-none tracking-[-0.03em] tabular-nums">
              {stats.currentStreak}
              <span className="ml-1 text-[14px] font-medium text-[var(--text-secondary)]">
                day{stats.currentStreak === 1 ? '' : 's'}
              </span>
            </span>
            <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
              Best {stats.longestStreak}d
            </span>
          </div>
          <p className="mt-2.5 text-[12px] text-[var(--text-secondary)]">
            {showStreakInfo ? stats.streakCriteriaExplanation : 'Consecutive active days'}
          </p>
        </div>

        <div className="ritual-card p-5">
          <p className="ritual-label">Overall Consistency</p>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="font-display text-[32px] font-bold leading-none tracking-[-0.03em] tabular-nums">
              {stats.overallConsistency}%
            </span>
            <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
              {stats.totalCompleted}/{stats.totalScheduled}
            </span>
          </div>
          <p className="mt-2.5 text-[12px] text-[var(--text-secondary)]">
            All scheduled occurrences to date
          </p>
        </div>
      </div>

      {/* Main Content Grid: Today's Habits + Daily Progress & Weekly Snapshot */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Today's Habits */}
        <section className="ritual-card flex flex-col lg:col-span-7 xl:col-span-8">
          <div className="flex items-center justify-between border-b border-[var(--border-color)] px-5 py-4">
            <div>
              <h2 className="font-display text-[16px] font-semibold">Today&apos;s Habits</h2>
              <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                {dailyProgress.completed} completed &middot; {dailyProgress.pending} pending
                {dailyProgress.skipped > 0 ? ` · ${dailyProgress.skipped} skipped` : ''}
              </p>
            </div>
            <Link
              to="/habits"
              className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <span>Manage</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {todaysHabits.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
              <p className="font-display text-[15px] font-semibold">
                No habits scheduled for today
              </p>
              <p className="mt-1.5 max-w-xs text-[13px] text-[var(--text-secondary)]">
                Create your first daily ritual to begin building measurable consistency.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingHabit(null);
                  setFormOpen(true);
                }}
                className="ritual-btn-primary mt-5 inline-flex items-center gap-2 px-4 py-2 text-[13px]"
              >
                <Plus className="h-4 w-4" />
                <span>Create first habit</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-color)]">
              {todaysHabits.map((item) => {
                const { habit, state, record, snapshot } = item;
                const Icon = getHabitIcon(habit.icon);
                const isCompleted = state === 'completed';
                const isSkipped = state === 'skipped';
                const isBusy = busyHabitId === habit.id;
                const targetVal = snapshot?.targetValue ?? habit.targetValue;
                const targetUnit = snapshot?.targetUnit ?? habit.targetUnit;
                const progressVal = record?.progress ?? 0;
                const progressPct =
                  habit.targetType !== 'binary' && targetVal > 0
                    ? Math.min(100, Math.round((progressVal / targetVal) * 100))
                    : isCompleted
                    ? 100
                    : 0;

                return (
                  <div
                    key={habit.id}
                    className={`px-5 py-3.5 transition-colors hover:bg-[var(--bg-subtle)] ${
                      isBusy ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      {/* Completion toggle button */}
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        disabled={isBusy}
                        onClick={() => handleToggleComplete(item)}
                        aria-label={
                          isCompleted ? `Undo ${habit.name}` : `Complete ${habit.name}`
                        }
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-all ${
                          isCompleted
                            ? 'border-[var(--state-completed)] bg-[var(--state-completed)] text-[var(--state-completed-text)]'
                            : isSkipped
                            ? 'border-[var(--border-strong)] bg-[var(--state-skipped-bg)] text-[var(--text-muted)]'
                            : 'border-[var(--border-strong)] bg-[var(--bg-main)] hover:border-[var(--accent-primary)]'
                        }`}
                      >
                        {isCompleted && (
                          <motion.span
                            initial={{ scale: 0.5, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ duration: 0.15 }}
                          >
                            <Check className="h-4 w-4" strokeWidth={2.5} />
                          </motion.span>
                        )}
                        {isSkipped && <Minus className="h-3.5 w-3.5" />}
                      </motion.button>

                      {/* Habit Info */}
                      <button
                        type="button"
                        onClick={() => setDetailHabitId(habit.id)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] sm:flex">
                          <Icon className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.8} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`truncate text-[14px] font-medium ${
                                isCompleted
                                  ? 'text-[var(--text-secondary)] line-through decoration-[var(--border-strong)]'
                                  : isSkipped
                                  ? 'text-[var(--text-muted)]'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {habit.name}
                            </span>
                            <span className="hidden rounded border border-[var(--border-color)] px-1.5 py-0.5 text-[10.5px] text-[var(--text-secondary)] sm:inline-block">
                              {habit.category}
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2.5 text-[12px] text-[var(--text-muted)]">
                            <span>
                              {formatTargetLabel(habit.targetType, targetVal, targetUnit)}
                            </span>
                            {habit.stats && habit.stats.currentStreak > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[var(--text-secondary)] tabular-nums">
                                <Flame className="h-3 w-3" />
                                {habit.stats.currentStreak}d
                              </span>
                            )}
                            {record?.note && (
                              <span className="truncate max-w-[180px] text-[var(--text-secondary)]">
                                &ldquo;{record.note}&rdquo;
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      {/* Numeric / Duration stepper */}
                      {habit.targetType !== 'binary' && (
                        <div className="flex items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] px-1.5 py-1">
                          <button
                            type="button"
                            disabled={isBusy || progressVal <= 0}
                            onClick={() => handleProgressDelta(item, -1)}
                            className="flex h-6 w-6 items-center justify-center rounded hover:bg-[var(--bg-hover)] disabled:opacity-35"
                            aria-label="Decrease progress"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-[54px] text-center text-[12px] font-medium tabular-nums">
                            {progressVal}/{targetVal}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleProgressDelta(item, 1)}
                            className="flex h-6 w-6 items-center justify-center rounded hover:bg-[var(--bg-hover)]"
                            aria-label="Increase progress"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      )}

                      {/* Note & Skip actions */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (noteOpenId === habit.id) {
                              setNoteOpenId(null);
                            } else {
                              setNoteOpenId(habit.id);
                              setNoteDraft(record?.note || '');
                            }
                          }}
                          className={`rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)] ${
                            record?.note
                              ? 'text-[var(--text-primary)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                          title="Add or edit daily note"
                          aria-label="Daily note"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleSkip(item)}
                          className={`rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)] ${
                            isSkipped
                              ? 'bg-[var(--bg-hover)] text-[var(--text-primary)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                          title={isSkipped ? 'Undo skip' : 'Mark skipped'}
                          aria-label={isSkipped ? 'Undo skip' : 'Mark skipped'}
                        >
                          <SkipForward className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Progress bar for measurable habits */}
                    {habit.targetType !== 'binary' && (
                      <div className="mt-2.5 pl-10">
                        <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-hover)]">
                          <motion.div
                            initial={false}
                            animate={{ width: `${progressPct}%` }}
                            transition={{ duration: 0.25 }}
                            className="h-full rounded-full bg-[var(--accent-primary)]"
                          />
                        </div>
                      </div>
                    )}

                    {/* Inline note editor */}
                    {noteOpenId === habit.id && (
                      <div className="mt-3 flex items-center gap-2 pl-10">
                        <input
                          type="text"
                          maxLength={500}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Add a brief observation for today..."
                          className="ritual-input flex-1 px-3 py-1.5 text-[12.5px]"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveNote(item)}
                          className="ritual-btn-primary px-3 py-1.5 text-[12px]"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setNoteOpenId(null)}
                          className="ritual-btn-secondary px-2.5 py-1.5 text-[12px]"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Daily Progress + Weekly Snapshot */}
        <div className="space-y-6 lg:col-span-5 xl:col-span-4">
          {/* Daily Progress Indicator */}
          <section className="ritual-card p-5">
            <p className="ritual-label">Daily Progress</p>
            <div className="mt-4 flex items-center gap-5">
              <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
                <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="44"
                    fill="none"
                    stroke="var(--border-color)"
                    strokeWidth="7"
                  />
                  <motion.circle
                    cx="50"
                    cy="50"
                    r="44"
                    fill="none"
                    stroke="var(--accent-primary)"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    initial={false}
                    animate={{ strokeDashoffset }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  />
                </svg>
                <span className="absolute font-display text-[19px] font-bold tabular-nums">
                  {Math.round(pct)}%
                </span>
              </div>

              <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-2.5 text-[12.5px]">
                <div>
                  <p className="text-[var(--text-muted)]">Scheduled</p>
                  <p className="font-display text-[16px] font-semibold tabular-nums">
                    {dailyProgress.scheduled}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-muted)]">Completed</p>
                  <p className="font-display text-[16px] font-semibold tabular-nums">
                    {dailyProgress.completed}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-muted)]">Skipped</p>
                  <p className="font-display text-[16px] font-semibold tabular-nums">
                    {dailyProgress.skipped}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-muted)]">Pending</p>
                  <p className="font-display text-[16px] font-semibold tabular-nums">
                    {dailyProgress.pending}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Weekly Snapshot */}
          <section className="ritual-card p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="ritual-label">Weekly Snapshot</p>
                <p className="mt-1 font-display text-[22px] font-bold tabular-nums">
                  {weeklySnapshot.completionRate}%
                </p>
              </div>
              {weeklySnapshot.deltaVsPreviousWeek !== null && (
                <span className="rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)] px-2 py-1 text-[11.5px] font-medium text-[var(--text-secondary)] tabular-nums">
                  {weeklySnapshot.deltaVsPreviousWeek > 0 ? '+' : ''}
                  {weeklySnapshot.deltaVsPreviousWeek}% vs last wk
                </span>
              )}
            </div>

            <div className="mt-5 grid grid-cols-7 gap-2">
              {weeklySnapshot.dailyPerformance.map((day) => {
                const isBest =
                  weeklySnapshot.bestDay &&
                  weeklySnapshot.bestDay.date === day.date &&
                  day.completed > 0;
                const isToday = day.date === today;

                return (
                  <div key={day.date} className="flex flex-col items-center">
                    <span className="mb-1 text-[10px] text-[var(--text-muted)] tabular-nums">
                      {day.isFuture ? '—' : `${Math.round(day.percentage)}%`}
                    </span>
                    <div className="relative flex h-24 w-full items-end justify-center rounded-md bg-[var(--bg-secondary)] p-1">
                      <motion.div
                        initial={false}
                        animate={{ height: day.isFuture ? '0%' : `${Math.max(day.percentage, day.completed > 0 ? 10 : 0)}%` }}
                        transition={{ duration: 0.35 }}
                        className="w-full rounded-[3px]"
                        style={{
                          backgroundColor: isBest
                            ? 'var(--accent-primary)'
                            : 'var(--heat-3)',
                        }}
                      />
                    </div>
                    <span
                      className={`mt-1.5 text-[11px] ${
                        isToday
                          ? 'font-bold text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {day.dayLabel}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)] tabular-nums">
                      {day.completed}/{day.scheduled}
                    </span>
                  </div>
                );
              })}
            </div>

            {weeklySnapshot.bestDay && weeklySnapshot.bestDay.completed > 0 && (
              <p className="mt-4 border-t border-[var(--border-color)] pt-3 text-[12px] text-[var(--text-secondary)]">
                Best day:{' '}
                <strong className="text-[var(--text-primary)]">
                  {weeklySnapshot.bestDay.fullDayName}
                </strong>{' '}
                ({weeklySnapshot.bestDay.completed}/{weeklySnapshot.bestDay.scheduled} &middot;{' '}
                {weeklySnapshot.bestDay.percentage}%)
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Compact Heatmap Preview */}
      <section className="ritual-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="ritual-label">Consistency Cadence</p>
            <h2 className="mt-0.5 font-display text-[16px] font-semibold">
              Last 20 weeks of practice
            </h2>
          </div>
          <div className="flex items-center gap-4">
            {hoveredPreview && (
              <span className="hidden text-[12px] text-[var(--text-secondary)] sm:inline tabular-nums">
                {formatDisplayDate(hoveredPreview.date, preferences.dateFormat)} &middot;{' '}
                {hoveredPreview.completed}/{hoveredPreview.scheduled} ({hoveredPreview.percentage}%)
              </span>
            )}
            <Link
              to="/tracker"
              className="ritual-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px]"
            >
              <span>Open Full Tracker</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="inline-grid grid-flow-col grid-rows-7 gap-[4px]">
            {heatmapPreview.map((day) => (
              <button
                key={day.date}
                type="button"
                onMouseEnter={() => setHoveredPreview(day)}
                onMouseLeave={() => setHoveredPreview(null)}
                onClick={() => navigate(`/tracker?date=${day.date}`)}
                className="h-[13px] w-[13px] rounded-[2.5px] transition-transform hover:scale-125"
                style={{ backgroundColor: `var(--heat-${day.level})` }}
                title={`${formatDisplayDate(day.date, preferences.dateFormat)}: ${day.completed}/${day.scheduled} completed (${day.percentage}%)`}
                aria-label={`${day.date}: ${day.completed} of ${day.scheduled} completed`}
              />
            ))}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-[11.5px] text-[var(--text-muted)]">
          <span>Click any day to inspect or update records</span>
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
      </section>

      <HabitFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        habit={editingHabit}
      />

      <HabitDetailModal
        habitId={detailHabitId}
        onClose={() => setDetailHabitId(null)}
        onEdit={(h) => {
          setEditingHabit(h);
          setFormOpen(true);
        }}
        onArchiveToggle={handleArchiveToggle}
        onDeleteRequest={(h) => setDeletingHabit(h)}
      />

      <DeleteConfirmModal
        habit={deletingHabit}
        onClose={() => setDeletingHabit(null)}
      />
    </div>
  );
}
