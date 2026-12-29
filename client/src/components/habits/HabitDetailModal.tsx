import { useEffect, useState } from 'react';
import { Archive, Calendar, Clock, Edit3, Flame, RotateCcw, Trash2 } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Skeleton } from '../common/LoadingStates';
import { Habit, HabitRecord } from '../../types/ritual';
import { habitsApi } from '../../services/api';
import { getHabitIcon } from '../../utils/habitIcons';
import {
  formatDisplayDate,
  formatFrequencyLabel,
  formatTargetLabel,
  formatTimeDisplay,
} from '../../utils/dates';
import { useAuth } from '../../contexts/AuthContext';

interface HabitDetailModalProps {
  habitId: string | null;
  onClose: () => void;
  onEdit: (habit: Habit) => void;
  onArchiveToggle: (habit: Habit) => void;
  onDeleteRequest: (habit: Habit) => void;
}

export function HabitDetailModal({
  habitId,
  onClose,
  onEdit,
  onArchiveToggle,
  onDeleteRequest,
}: HabitDetailModalProps) {
  const { preferences, dataVersion } = useAuth();
  const [habit, setHabit] = useState<Habit | null>(null);
  const [recentRecords, setRecentRecords] = useState<HabitRecord[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!habitId) return;
    let active = true;
    setLoading(true);
    habitsApi
      .get(habitId)
      .then((res) => {
        if (!active) return;
        setHabit(res.habit);
        setRecentRecords(res.recentRecords);
      })
      .catch(() => {
        if (active) setHabit(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [habitId, dataVersion]);

  const Icon = getHabitIcon(habit?.icon);

  return (
    <Modal
      open={Boolean(habitId)}
      onClose={onClose}
      title={habit?.name || 'Habit details'}
      subtitle={habit?.description || undefined}
      maxWidthClass="max-w-xl"
    >
      {loading || !habit ? (
        <div className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header metadata */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)]">
                <Icon className="h-5 w-5" strokeWidth={1.8} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded border border-[var(--border-color)] bg-[var(--bg-card)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                    {habit.category}
                  </span>
                  {habit.archived && (
                    <span className="rounded bg-[var(--bg-hover)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                      Archived
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                  {formatFrequencyLabel(
                    habit.frequencyType,
                    habit.scheduledDays,
                    habit.daysPerWeek
                  )}{' '}
                  &middot; {formatTargetLabel(habit.targetType, habit.targetValue, habit.targetUnit)}
                </p>
              </div>
            </div>
            <div className="text-right text-[12px] text-[var(--text-secondary)]">
              <div className="flex items-center justify-end gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                <span>Started {formatDisplayDate(habit.startDate, preferences.dateFormat)}</span>
              </div>
              {habit.reminderTime && (
                <div className="mt-1 flex items-center justify-end gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{formatTimeDisplay(habit.reminderTime, preferences.timeFormat)}</span>
                </div>
              )}
            </div>
          </div>

          {/* Core Stats */}
          {habit.stats && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[var(--border-color)] p-3">
                <p className="ritual-label">Current Streak</p>
                <p className="mt-1.5 font-display text-[22px] font-bold tabular-nums">
                  {habit.stats.currentStreak}
                  <span className="ml-1 text-[12px] font-normal text-[var(--text-secondary)]">d</span>
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border-color)] p-3">
                <p className="ritual-label">Longest Streak</p>
                <p className="mt-1.5 font-display text-[22px] font-bold tabular-nums">
                  {habit.stats.longestStreak}
                  <span className="ml-1 text-[12px] font-normal text-[var(--text-secondary)]">d</span>
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border-color)] p-3">
                <p className="ritual-label">Completion</p>
                <p className="mt-1.5 font-display text-[22px] font-bold tabular-nums">
                  {habit.stats.completionRate}%
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border-color)] p-3">
                <p className="ritual-label">Completed</p>
                <p className="mt-1.5 font-display text-[22px] font-bold tabular-nums">
                  {habit.stats.totalCompleted}
                  <span className="ml-1 text-[12px] font-normal text-[var(--text-secondary)]">
                    /{habit.stats.totalScheduled}
                  </span>
                </p>
              </div>
            </div>
          )}

          {/* Notes */}
          {habit.notes && (
            <div>
              <p className="ritual-label mb-1.5">Notes</p>
              <p className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[var(--text-primary)]">
                {habit.notes}
              </p>
            </div>
          )}

          {/* Historical Streaks */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="ritual-label">Streak History</p>
              <span className="text-[11px] text-[var(--text-muted)]">
                Respects scheduled days only
              </span>
            </div>
            {habit.stats && habit.stats.streakHistory.length > 0 ? (
              <div className="space-y-1.5">
                {habit.stats.streakHistory.slice(0, 6).map((run, idx) => (
                  <div
                    key={`${run.startDate}-${idx}`}
                    className="flex items-center justify-between rounded-lg border border-[var(--border-color)] px-3 py-2 text-[12.5px]"
                  >
                    <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                      <Flame className="h-3.5 w-3.5 text-[var(--text-primary)]" />
                      <span>
                        {formatDisplayDate(run.startDate, preferences.dateFormat)} &mdash;{' '}
                        {formatDisplayDate(run.endDate, preferences.dateFormat)}
                      </span>
                    </div>
                    <span className="font-display font-semibold tabular-nums">
                      {run.length} day{run.length === 1 ? '' : 's'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-[var(--border-color)] px-3.5 py-4 text-center text-[13px] text-[var(--text-muted)]">
                No completed streaks recorded yet.
              </p>
            )}
          </div>

          {/* Recent Activity Log */}
          <div>
            <p className="ritual-label mb-2">Recent Records</p>
            {recentRecords.length > 0 ? (
              <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                {recentRecords.slice(0, 14).map((rec) => (
                  <div
                    key={`${rec.habitId}-${rec.date}`}
                    className="flex items-center justify-between rounded-lg border border-[var(--border-color)] px-3 py-2 text-[12.5px]"
                  >
                    <div>
                      <span className="font-medium">
                        {formatDisplayDate(rec.date, preferences.dateFormat)}
                      </span>
                      {rec.note && (
                        <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
                          {rec.note}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {habit.targetType !== 'binary' && (
                        <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                          {rec.progress}/{rec.targetSnapshot || habit.targetValue}{' '}
                          {habit.targetUnit}
                        </span>
                      )}
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize ${
                          rec.status === 'completed'
                            ? 'bg-[var(--state-completed)] text-[var(--state-completed-text)]'
                            : rec.status === 'skipped'
                            ? 'bg-[var(--state-skipped-bg)] text-[var(--text-secondary)]'
                            : 'border border-[var(--border-color)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {rec.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-[var(--border-color)] px-3.5 py-4 text-center text-[13px] text-[var(--text-muted)]">
                No daily logs recorded yet.
              </p>
            )}
          </div>

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-color)] pt-4">
            <button
              type="button"
              onClick={() => {
                onClose();
                onDeleteRequest(habit);
              }}
              className="ritual-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onArchiveToggle(habit);
                  onClose();
                }}
                className="ritual-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px]"
              >
                {habit.archived ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Restore</span>
                  </>
                ) : (
                  <>
                    <Archive className="h-3.5 w-3.5" />
                    <span>Archive</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(habit);
                }}
                className="ritual-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-[12.5px]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit habit</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
