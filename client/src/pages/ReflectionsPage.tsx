import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { reflectionsApi } from '../services/api';
import {
  Reflection,
  ReflectionFields,
  ReflectionPeriodType,
} from '../types/ritual';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  addDays,
  formatDisplayDate,
  formatFullDateLong,
  getLocalTodayStr,
  getWeekStart,
  MONTH_NAMES,
} from '../utils/dates';
import { Skeleton } from '../components/common/LoadingStates';
import { Modal } from '../components/common/Modal';

interface PromptDef {
  key: keyof ReflectionFields;
  label: string;
  placeholder: string;
}

const PROMPTS: Record<ReflectionPeriodType, PromptDef[]> = {
  daily: [
    {
      key: 'wentWell',
      label: 'What went well today?',
      placeholder: 'Moments of clarity, completed rituals, or positive momentum...',
    },
    {
      key: 'couldImprove',
      label: 'What could be improved?',
      placeholder: 'Friction points, distractions, or adjustments for tomorrow...',
    },
    {
      key: 'notes',
      label: 'Notes and observations',
      placeholder: 'Energy levels, environment cues, or quiet thoughts...',
    },
  ],
  weekly: [
    {
      key: 'achievements',
      label: 'Weekly achievements',
      placeholder: 'Key milestones, strong streaks, and consistent execution...',
    },
    {
      key: 'challenges',
      label: 'Challenges',
      placeholder: 'What disrupted your routine or required extra discipline?',
    },
    {
      key: 'habitsAttention',
      label: 'Habits that need attention',
      placeholder: 'Which practices drifted and how will you simplify them?',
    },
    {
      key: 'nextWeekPlans',
      label: 'Plans for next week',
      placeholder: 'Intentions, schedule adjustments, and top priorities...',
    },
  ],
  monthly: [
    {
      key: 'progress',
      label: 'Monthly progress',
      placeholder: 'Overall trajectory across your habits and personal systems...',
    },
    {
      key: 'improvements',
      label: 'Major improvements',
      placeholder: 'What became noticeably easier or more automatic this month?',
    },
    {
      key: 'inconsistencies',
      label: 'Inconsistencies',
      placeholder: 'Patterns behind missed days or dipped completion rates...',
    },
    {
      key: 'futureGoals',
      label: 'Future goals',
      placeholder: 'Focus areas and refinements for the upcoming month...',
    },
  ],
};

function shiftMonthKey(ym: string, delta: number): string {
  const [yStr, mStr] = ym.split('-');
  let y = Number(yStr);
  let m = Number(mStr) + delta;
  if (m < 1) {
    m = 12;
    y -= 1;
  } else if (m > 12) {
    m = 1;
    y += 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
}

export function ReflectionsPage() {
  const { preferences } = useAuth();
  const { toast } = useToast();
  const today = getLocalTodayStr();

  const [periodType, setPeriodType] = useState<ReflectionPeriodType>('daily');
  const [dailyKey, setDailyKey] = useState(today);
  const [weeklyKey, setWeeklyKey] = useState(getWeekStart(today, preferences.firstDayOfWeek));
  const [monthlyKey, setMonthlyKey] = useState(today.slice(0, 7));

  const periodKey =
    periodType === 'daily'
      ? dailyKey
      : periodType === 'weekly'
      ? weeklyKey
      : monthlyKey;

  const [currentEntry, setCurrentEntry] = useState<Reflection | null>(null);
  const [fields, setFields] = useState<ReflectionFields>({});
  const [rating, setRating] = useState<number | null>(null);
  const [entries, setEntries] = useState<Reflection[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Reflection | null>(null);

  const loadList = async (type: ReflectionPeriodType) => {
    try {
      const res = await reflectionsApi.list(type);
      setEntries(res.reflections);
    } catch {
      setEntries([]);
    }
  };

  useEffect(() => {
    void loadList(periodType);
  }, [periodType]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    reflectionsApi
      .get(periodType, periodKey)
      .then((res) => {
        if (!active) return;
        setCurrentEntry(res.reflection);
        setFields(res.reflection?.fields || {});
        setRating(res.reflection?.rating ?? null);
      })
      .catch(() => {
        if (!active) return;
        setCurrentEntry(null);
        setFields({});
        setRating(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [periodType, periodKey]);

  const navigatePeriod = (delta: number) => {
    if (periodType === 'daily') setDailyKey((k) => addDays(k, delta));
    else if (periodType === 'weekly') setWeeklyKey((k) => addDays(k, delta * 7));
    else setMonthlyKey((k) => shiftMonthKey(k, delta));
  };

  const resetToCurrent = () => {
    if (periodType === 'daily') setDailyKey(today);
    else if (periodType === 'weekly')
      setWeeklyKey(getWeekStart(today, preferences.firstDayOfWeek));
    else setMonthlyKey(today.slice(0, 7));
  };

  const formatPeriodTitle = (type: ReflectionPeriodType, key: string) => {
    if (type === 'daily') return formatFullDateLong(key);
    if (type === 'weekly') {
      const end = addDays(key, 6);
      return `Week of ${formatDisplayDate(key, preferences.dateFormat)} — ${formatDisplayDate(
        end,
        preferences.dateFormat
      )}`;
    }
    const [y, m] = key.split('-').map(Number);
    return `${MONTH_NAMES[(m || 1) - 1]} ${y}`;
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await reflectionsApi.save(periodType, periodKey, { fields, rating });
      setCurrentEntry(res.reflection);
      await loadList(periodType);
      toast('Reflection saved.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save reflection.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await reflectionsApi.remove(deleteTarget.id);
      if (currentEntry?.id === deleteTarget.id) {
        setCurrentEntry(null);
        setFields({});
        setRating(null);
      }
      await loadList(periodType);
      toast('Reflection deleted.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to delete reflection.', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const selectHistoryEntry = (entry: Reflection) => {
    if (entry.periodType === 'daily') setDailyKey(entry.periodKey);
    else if (entry.periodType === 'weekly') setWeeklyKey(entry.periodKey);
    else setMonthlyKey(entry.periodKey);
  };

  const prompts = PROMPTS[periodType];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="ritual-label">Personal Journal</p>
          <h1 className="mt-1 font-display text-[28px] font-semibold tracking-[-0.025em]">
            Reflections
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            Pause, observe patterns, and refine your practice over time.
          </p>
        </div>

        {/* Period Type Tabs */}
        <div className="inline-flex rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-0.5">
          {(
            [
              { id: 'daily', label: 'Daily' },
              { id: 'weekly', label: 'Weekly' },
              { id: 'monthly', label: 'Monthly' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriodType(tab.id)}
              className={`rounded-md px-4 py-1.5 text-[13px] font-medium transition-colors ${
                periodType === tab.id
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Reflection Editor */}
        <section className="ritual-card flex flex-col lg:col-span-8">
          {/* Period Navigator */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] px-5 py-4">
            <div>
              <p className="ritual-label">{periodType} entry</p>
              <h2 className="mt-0.5 font-editorial text-[20px] font-medium">
                {formatPeriodTitle(periodType, periodKey)}
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              {periodType === 'daily' && (
                <input
                  type="date"
                  aria-label="Choose date"
                  value={dailyKey}
                  onChange={(e) => e.target.value && setDailyKey(e.target.value)}
                  className="ritual-input h-8 px-2.5 text-[12px]"
                />
              )}
              <button
                type="button"
                onClick={() => navigatePeriod(-1)}
                className="ritual-btn-secondary flex h-8 w-8 items-center justify-center"
                aria-label="Previous period"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={resetToCurrent}
                className="ritual-btn-secondary inline-flex h-8 items-center gap-1 px-2.5 text-[12px]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Current</span>
              </button>
              <button
                type="button"
                onClick={() => navigatePeriod(1)}
                className="ritual-btn-secondary flex h-8 w-8 items-center justify-center"
                aria-label="Next period"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="space-y-4 p-6">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : (
            <div className="space-y-5 p-6">
              {/* Calm 1-5 consistency pulse */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] px-4 py-2.5">
                <span className="text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Focus &amp; alignment rating
                </span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(rating === n ? null : n)}
                      className={`h-7 w-7 rounded-md border text-[12px] font-semibold transition-colors tabular-nums ${
                        rating === n
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                          : 'border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              {prompts.map((p) => (
                <div key={p.key}>
                  <label
                    htmlFor={`refl-${p.key}`}
                    className="mb-1.5 block font-display text-[13.5px] font-semibold text-[var(--text-primary)]"
                  >
                    {p.label}
                  </label>
                  <textarea
                    id={`refl-${p.key}`}
                    rows={3}
                    value={fields[p.key] || ''}
                    onChange={(e) =>
                      setFields((prev) => ({ ...prev, [p.key]: e.target.value }))
                    }
                    placeholder={p.placeholder}
                    className="ritual-input w-full resize-y px-3.5 py-2.5 text-[14px] leading-relaxed"
                  />
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-color)] pt-4">
                <div>
                  {currentEntry && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(currentEntry)}
                      className="ritual-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete entry</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="ritual-btn-primary inline-flex items-center gap-2 px-5 py-2 text-[13.5px]"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>{currentEntry ? 'Update reflection' : 'Save reflection'}</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Past Entries Sidebar */}
        <aside className="ritual-card flex flex-col lg:col-span-4">
          <div className="border-b border-[var(--border-color)] px-5 py-4">
            <p className="ritual-label">Archive</p>
            <h3 className="mt-0.5 font-display text-[15.5px] font-semibold capitalize">
              Past {periodType} entries ({entries.length})
            </h3>
          </div>

          <div className="max-h-[540px] flex-1 divide-y divide-[var(--border-color)] overflow-y-auto">
            {entries.length === 0 ? (
              <div className="px-5 py-12 text-center text-[13px] text-[var(--text-muted)]">
                No {periodType} reflections recorded yet.
              </div>
            ) : (
              entries.map((entry) => {
                const isSelected = entry.periodKey === periodKey;
                const preview =
                  Object.values(entry.fields || {}).find((v) => v && v.trim().length > 0) ||
                  'Empty reflection';

                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => selectHistoryEntry(entry)}
                    className={`w-full px-5 py-3.5 text-left transition-colors hover:bg-[var(--bg-hover)] ${
                      isSelected ? 'bg-[var(--bg-secondary)]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                        {entry.periodType === 'daily'
                          ? formatDisplayDate(entry.periodKey, preferences.dateFormat)
                          : entry.periodType === 'weekly'
                          ? `Wk ${formatDisplayDate(entry.periodKey, preferences.dateFormat)}`
                          : formatPeriodTitle('monthly', entry.periodKey)}
                      </span>
                      {entry.rating && (
                        <span className="rounded border border-[var(--border-color)] px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums text-[var(--text-secondary)]">
                          {entry.rating}/5
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[12px] text-[var(--text-secondary)]">
                      {preview}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </aside>
      </div>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete reflection?"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-[13.5px] text-[var(--text-secondary)]">
            This will permanently delete your {deleteTarget?.periodType} reflection for{' '}
            <strong className="text-[var(--text-primary)]">
              {deleteTarget ? formatPeriodTitle(deleteTarget.periodType, deleteTarget.periodKey) : ''}
            </strong>
            .
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="ritual-btn-secondary px-4 py-2 text-[13px]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              className="ritual-btn-primary px-4 py-2 text-[13px]"
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
