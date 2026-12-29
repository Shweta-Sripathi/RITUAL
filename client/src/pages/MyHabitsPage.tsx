import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Edit3,
  Flame,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { habitsApi } from '../services/api';
import { Habit } from '../types/ritual';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { formatFrequencyLabel, formatTargetLabel } from '../utils/dates';
import { getHabitIcon, PREDEFINED_CATEGORIES } from '../utils/habitIcons';
import { Skeleton } from '../components/common/LoadingStates';
import { HabitFormModal } from '../components/habits/HabitFormModal';
import { HabitDetailModal } from '../components/habits/HabitDetailModal';
import { DeleteConfirmModal } from '../components/habits/DeleteConfirmModal';

export function MyHabitsPage() {
  const { preferences, dataVersion, bumpDataVersion } = useAuth();
  const { toast } = useToast();

  const [habits, setHabits] = useState<Habit[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [detailHabitId, setDetailHabitId] = useState<string | null>(null);
  const [deletingHabit, setDeletingHabit] = useState<Habit | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    habitsApi
      .list({ status: 'all' })
      .then((res) => {
        if (active) setHabits(res.habits);
      })
      .catch((err) => {
        toast(err instanceof Error ? err.message : 'Unable to load habits.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dataVersion, toast]);

  const categories = useMemo(() => {
    const used = new Set<string>([
      ...PREDEFINED_CATEGORIES,
      ...(preferences.customCategories || []),
      ...habits.map((h) => h.category),
    ]);
    return ['All', ...Array.from(used)];
  }, [habits, preferences.customCategories]);

  const filteredHabits = useMemo(() => {
    return habits.filter((h) => {
      if (statusFilter === 'active' && h.archived) return false;
      if (statusFilter === 'archived' && !h.archived) return false;
      if (categoryFilter !== 'All' && h.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !h.name.toLowerCase().includes(q) &&
          !h.description.toLowerCase().includes(q) &&
          !h.category.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [habits, statusFilter, categoryFilter, search]);

  const activeCount = habits.filter((h) => !h.archived).length;
  const archivedCount = habits.filter((h) => h.archived).length;

  const handleArchiveToggle = async (habit: Habit) => {
    try {
      if (habit.archived) {
        await habitsApi.restore(habit.id);
        toast(`Restored "${habit.name}".`, 'success');
      } else {
        await habitsApi.archive(habit.id);
        toast(`Archived "${habit.name}". Historical records remain intact.`, 'success');
      }
      bumpDataVersion();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="ritual-label">Practice Library</p>
          <h1 className="mt-1 font-display text-[28px] font-semibold tracking-[-0.025em]">
            My Habits
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            {activeCount} active &middot; {archivedCount} archived
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingHabit(null);
            setFormOpen(true);
          }}
          className="ritual-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2 text-[13.5px]"
        >
          <Plus className="h-4 w-4" />
          <span>New Habit</span>
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="ritual-card space-y-3.5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search habits by name, description, or category..."
              className="ritual-input w-full py-2 pl-9 pr-3.5 text-[13.5px]"
            />
          </div>

          {/* Active / Archived / All */}
          <div className="inline-flex rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-0.5">
            {(
              [
                { id: 'active', label: `Active (${activeCount})` },
                { id: 'archived', label: `Archived (${archivedCount})` },
                { id: 'all', label: `All (${habits.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                  statusFilter === tab.id
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-md border px-2.5 py-1 text-[12px] transition-colors ${
                categoryFilter === cat
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-contrast)]'
                  : 'border-[var(--border-color)] bg-[var(--bg-main)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Habit List */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : filteredHabits.length === 0 ? (
        <div className="ritual-card px-6 py-16 text-center">
          <p className="font-display text-[16px] font-semibold">No matching habits</p>
          <p className="mt-1.5 text-[13.5px] text-[var(--text-secondary)]">
            {habits.length === 0
              ? 'Create your first habit to start tracking your consistency.'
              : 'Try adjusting your search or filter criteria.'}
          </p>
          {habits.length === 0 && (
            <button
              type="button"
              onClick={() => {
                setEditingHabit(null);
                setFormOpen(true);
              }}
              className="ritual-btn-primary mt-5 inline-flex items-center gap-2 px-4 py-2 text-[13px]"
            >
              <Plus className="h-4 w-4" />
              <span>Create habit</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredHabits.map((habit) => {
            const Icon = getHabitIcon(habit.icon);
            const rate = habit.stats?.completionRate ?? 0;
            const streak = habit.stats?.currentStreak ?? 0;

            return (
              <div
                key={habit.id}
                className={`ritual-card flex flex-col justify-between p-5 transition-colors hover:border-[var(--border-strong)] ${
                  habit.archived ? 'opacity-75' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setDetailHabitId(habit.id)}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left"
                    >
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)]">
                        <Icon className="h-4 w-4" strokeWidth={1.85} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate font-display text-[15.5px] font-semibold">
                            {habit.name}
                          </h3>
                          {habit.archived && (
                            <span className="shrink-0 rounded bg-[var(--bg-hover)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--text-secondary)]">
                              Archived
                            </span>
                          )}
                        </div>
                        {habit.description && (
                          <p className="mt-0.5 line-clamp-2 text-[12.5px] text-[var(--text-secondary)]">
                            {habit.description}
                          </p>
                        )}
                      </div>
                    </button>

                    {/* Quick actions */}
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingHabit(habit);
                          setFormOpen(true);
                        }}
                        className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                        title="Edit habit"
                        aria-label={`Edit ${habit.name}`}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleArchiveToggle(habit)}
                        className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                        title={habit.archived ? 'Restore habit' : 'Archive habit'}
                        aria-label={
                          habit.archived ? `Restore ${habit.name}` : `Archive ${habit.name}`
                        }
                      >
                        {habit.archived ? (
                          <RotateCcw className="h-3.5 w-3.5" />
                        ) : (
                          <Archive className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingHabit(habit)}
                        className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                        title="Delete habit"
                        aria-label={`Delete ${habit.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Metadata tags */}
                  <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--text-secondary)]">
                    <span className="rounded border border-[var(--border-color)] bg-[var(--bg-secondary)] px-2 py-0.5 font-medium">
                      {habit.category}
                    </span>
                    <span className="rounded border border-[var(--border-color)] px-2 py-0.5">
                      {formatFrequencyLabel(
                        habit.frequencyType,
                        habit.scheduledDays,
                        habit.daysPerWeek
                      )}
                    </span>
                    <span className="rounded border border-[var(--border-color)] px-2 py-0.5">
                      {formatTargetLabel(habit.targetType, habit.targetValue, habit.targetUnit)}
                    </span>
                  </div>
                </div>

                {/* Footer metrics */}
                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-color)] pt-3.5">
                  <div className="flex items-center gap-4 text-[12.5px]">
                    <span className="inline-flex items-center gap-1 font-medium tabular-nums">
                      <Flame className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                      {streak}d streak
                    </span>
                    <span className="text-[var(--text-secondary)] tabular-nums">
                      {rate}% consistency
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailHabitId(habit.id)}
                    className="text-[12px] font-medium text-[var(--text-secondary)] underline-offset-4 hover:text-[var(--text-primary)] hover:underline"
                  >
                    Details
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
