import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Minus, Plus, SkipForward, X } from 'lucide-react';
import { DayActivityResponse, DayHabitItem } from '../../types/ritual';
import { recordsApi } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { formatFullDateLong, formatTargetLabel } from '../../utils/dates';
import { getHabitIcon } from '../../utils/habitIcons';
import { Skeleton } from '../common/LoadingStates';

interface DailyActivityDrawerProps {
  date: string | null;
  onClose: () => void;
}

export function DailyActivityDrawer({ date, onClose }: DailyActivityDrawerProps) {
  const { dataVersion, bumpDataVersion } = useAuth();
  const { toast } = useToast();
  const [activity, setActivity] = useState<DayActivityResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!date) return;
    let active = true;
    setLoading(true);
    recordsApi
      .getDay(date)
      .then((res) => {
        if (active) setActivity(res);
      })
      .catch(() => {
        if (active) setActivity(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [date, dataVersion]);

  useEffect(() => {
    if (!date) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [date, onClose]);

  const updateItem = async (
    item: DayHabitItem,
    nextStatus: 'completed' | 'skipped' | 'pending',
    nextProgress?: number
  ) => {
    if (!date || activity?.isFuture) return;
    const target = item.snapshot?.targetValue ?? item.habit.targetValue;
    setBusyId(item.habit.id);
    try {
      await recordsApi.upsert({
        habitId: item.habit.id,
        date,
        status: nextStatus,
        progress:
          nextProgress !== undefined
            ? nextProgress
            : nextStatus === 'completed'
            ? target
            : 0,
      });
      bumpDataVersion();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to update record.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AnimatePresence>
      {date && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[var(--border-color)] bg-[var(--bg-card)] shadow-[var(--shadow-md)]"
          >
            <div className="flex items-start justify-between border-b border-[var(--border-color)] px-5 py-4">
              <div>
                <p className="ritual-label">Daily Activity</p>
                <h3 className="mt-1 font-display text-[17px] font-semibold">
                  {formatFullDateLong(date)}
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                aria-label="Close daily panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {loading || !activity ? (
                <div className="space-y-3">
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Summary metrics */}
                  <div className="grid grid-cols-4 gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)] p-3 text-center">
                    <div>
                      <p className="text-[10.5px] uppercase text-[var(--text-muted)]">Rate</p>
                      <p className="mt-0.5 font-display text-[17px] font-bold tabular-nums">
                        {activity.isFuture ? '—' : `${activity.summary.percentage}%`}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10.5px] uppercase text-[var(--text-muted)]">Done</p>
                      <p className="mt-0.5 font-display text-[17px] font-bold tabular-nums">
                        {activity.summary.completed}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10.5px] uppercase text-[var(--text-muted)]">Skipped</p>
                      <p className="mt-0.5 font-display text-[17px] font-bold tabular-nums">
                        {activity.summary.skipped}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10.5px] uppercase text-[var(--text-muted)]">Sched.</p>
                      <p className="mt-0.5 font-display text-[17px] font-bold tabular-nums">
                        {activity.summary.scheduled}
                      </p>
                    </div>
                  </div>

                  {activity.isFuture && (
                    <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-[12.5px] text-[var(--text-secondary)]">
                      This is a future date. Completions can only be logged up to today.
                    </div>
                  )}

                  {activity.items.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[var(--border-color)] px-4 py-10 text-center text-[13px] text-[var(--text-muted)]">
                      No habits were scheduled on this date.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {activity.items.map((item) => {
                        const Icon = getHabitIcon(item.habit.icon);
                        const isCompleted = item.state === 'completed';
                        const isSkipped = item.state === 'skipped';
                        const isBusy = busyId === item.habit.id;
                        const target = item.snapshot?.targetValue ?? item.habit.targetValue;
                        const unit = item.snapshot?.targetUnit ?? item.habit.targetUnit;
                        const prog = item.record?.progress ?? 0;

                        return (
                          <div
                            key={item.habit.id}
                            className={`rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-3.5 ${
                              isBusy ? 'opacity-65' : ''
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                disabled={activity.isFuture || isBusy}
                                onClick={() =>
                                  updateItem(item, isCompleted ? 'pending' : 'completed')
                                }
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                                  isCompleted
                                    ? 'border-[var(--state-completed)] bg-[var(--state-completed)] text-[var(--state-completed-text)]'
                                    : isSkipped
                                    ? 'border-[var(--border-strong)] bg-[var(--state-skipped-bg)] text-[var(--text-muted)]'
                                    : 'border-[var(--border-strong)] hover:border-[var(--accent-primary)]'
                                } disabled:cursor-not-allowed disabled:opacity-40`}
                                aria-label={`Toggle ${item.habit.name}`}
                              >
                                {isCompleted && <Check className="h-4 w-4" strokeWidth={2.5} />}
                                {isSkipped && <Minus className="h-3.5 w-3.5" />}
                              </button>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
                                  <span className="truncate text-[13.5px] font-medium">
                                    {item.habit.name}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[11.5px] text-[var(--text-muted)]">
                                  {item.habit.category} &middot;{' '}
                                  {formatTargetLabel(item.habit.targetType, target, unit)} &middot;{' '}
                                  <span className="capitalize">{item.state.replace('_', ' ')}</span>
                                </p>
                              </div>

                              <button
                                type="button"
                                disabled={activity.isFuture || isBusy}
                                onClick={() =>
                                  updateItem(item, isSkipped ? 'pending' : 'skipped', 0)
                                }
                                className={`rounded-md p-1.5 transition-colors hover:bg-[var(--bg-hover)] disabled:opacity-40 ${
                                  isSkipped
                                    ? 'bg-[var(--bg-hover)] text-[var(--text-primary)]'
                                    : 'text-[var(--text-muted)]'
                                }`}
                                title={isSkipped ? 'Undo skip' : 'Mark skipped'}
                                aria-label="Skip habit"
                              >
                                <SkipForward className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            {item.habit.targetType !== 'binary' && !activity.isFuture && (
                              <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border-color)] pt-2.5 pl-10">
                                <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                                  Progress: {prog} / {target} {unit}
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={isBusy || prog <= 0}
                                    onClick={() => {
                                      const step = target >= 1000 ? 500 : target >= 60 ? 10 : 1;
                                      const next = Math.max(0, prog - step);
                                      updateItem(item, next >= target ? 'completed' : 'pending', next);
                                    }}
                                    className="ritual-btn-secondary flex h-6 w-6 items-center justify-center"
                                    aria-label="Decrease"
                                  >
                                    <Minus className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => {
                                      const step = target >= 1000 ? 500 : target >= 60 ? 10 : 1;
                                      const next = prog + step;
                                      updateItem(item, next >= target ? 'completed' : 'pending', next);
                                    }}
                                    className="ritual-btn-secondary flex h-6 w-6 items-center justify-center"
                                    aria-label="Increase"
                                  >
                                    <Plus className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
