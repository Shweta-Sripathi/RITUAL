import React, { useEffect, useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Habit, FrequencyType, TargetType } from '../../types/ritual';
import { habitsApi, HabitPayload } from '../../services/api';
import { getLocalTodayStr, WEEKDAY_SHORT } from '../../utils/dates';
import { HABIT_ICON_LIST, PREDEFINED_CATEGORIES } from '../../utils/habitIcons';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

interface HabitFormModalProps {
  open: boolean;
  onClose: () => void;
  habit?: Habit | null;
  onSaved?: (habit: Habit) => void;
}

export function HabitFormModal({ open, onClose, habit, onSaved }: HabitFormModalProps) {
  const { preferences, updatePreferences, bumpDataVersion } = useAuth();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Personal');
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [icon, setIcon] = useState('target');
  const [frequencyType, setFrequencyType] = useState<FrequencyType>('daily');
  const [scheduledDays, setScheduledDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [daysPerWeek, setDaysPerWeek] = useState(3);
  const [targetType, setTargetType] = useState<TargetType>('binary');
  const [targetValue, setTargetValue] = useState(30);
  const [targetUnit, setTargetUnit] = useState('minutes');
  const [startDate, setStartDate] = useState(getLocalTodayStr());
  const [reminderTime, setReminderTime] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const allCategories = [
    ...PREDEFINED_CATEGORIES,
    ...(preferences.customCategories || []).filter(
      (c) => !(PREDEFINED_CATEGORIES as readonly string[]).includes(c)
    ),
  ];

  useEffect(() => {
    if (!open) return;
    setError('');
    setShowAddCategory(false);
    setNewCategoryInput('');
    if (habit) {
      setName(habit.name);
      setDescription(habit.description || '');
      setCategory(habit.category || 'Personal');
      setIcon(habit.icon || 'target');
      setFrequencyType(habit.frequencyType);
      setScheduledDays(
        habit.scheduledDays?.length ? habit.scheduledDays : [1, 2, 3, 4, 5]
      );
      setDaysPerWeek(habit.daysPerWeek || 3);
      setTargetType(habit.targetType);
      setTargetValue(habit.targetValue || 1);
      setTargetUnit(habit.targetUnit || '');
      setStartDate(habit.startDate || getLocalTodayStr());
      setReminderTime(habit.reminderTime || '');
      setNotes(habit.notes || '');
    } else {
      setName('');
      setDescription('');
      setCategory('Personal');
      setIcon('target');
      setFrequencyType('daily');
      setScheduledDays([1, 2, 3, 4, 5]);
      setDaysPerWeek(3);
      setTargetType('binary');
      setTargetValue(30);
      setTargetUnit('minutes');
      setStartDate(getLocalTodayStr());
      setReminderTime('');
      setNotes('');
    }
  }, [open, habit]);

  const toggleWeekday = (dayIdx: number) => {
    setScheduledDays((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx].sort()
    );
  };

  const handleAddCustomCategory = async () => {
    const trimmed = newCategoryInput.trim();
    if (!trimmed) return;
    if (!allCategories.includes(trimmed)) {
      await updatePreferences({
        customCategories: [...(preferences.customCategories || []), trimmed],
      });
    }
    setCategory(trimmed);
    setNewCategoryInput('');
    setShowAddCategory(false);
  };

  const handleTargetTypeChange = (next: TargetType) => {
    setTargetType(next);
    if (next === 'duration') {
      if (!targetUnit || targetUnit === 'litres' || targetUnit === 'steps' || targetUnit === 'pages') {
        setTargetUnit('minutes');
      }
      if (targetValue <= 1) setTargetValue(30);
    } else if (next === 'numeric') {
      if (!targetUnit || targetUnit === 'minutes' || targetUnit === 'hours') {
        setTargetUnit('units');
      }
      if (targetValue <= 1) setTargetValue(8);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Please enter a habit name.');
      return;
    }
    if (frequencyType === 'weekdays' && scheduledDays.length === 0) {
      setError('Please select at least one day of the week.');
      return;
    }
    if (targetType !== 'binary' && (!targetValue || targetValue <= 0)) {
      setError('Target value must be greater than 0.');
      return;
    }

    const payload: HabitPayload = {
      name: name.trim(),
      description: description.trim(),
      category,
      icon,
      frequencyType,
      scheduledDays: frequencyType === 'weekdays' ? scheduledDays : [0, 1, 2, 3, 4, 5, 6],
      daysPerWeek:
        frequencyType === 'custom_weekly'
          ? daysPerWeek
          : frequencyType === 'weekdays'
          ? scheduledDays.length
          : 7,
      targetType,
      targetValue: targetType === 'binary' ? 1 : Number(targetValue),
      targetUnit: targetType === 'binary' ? '' : targetUnit.trim(),
      startDate,
      reminderTime,
      notes: notes.trim(),
    };

    setSubmitting(true);
    try {
      const res = habit
        ? await habitsApi.update(habit.id, payload)
        : await habitsApi.create(payload);
      bumpDataVersion();
      toast(habit ? 'Habit updated.' : 'Habit created.', 'success');
      onSaved?.(res.habit);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save habit.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={habit ? 'Edit habit' : 'New habit'}
      subtitle={
        habit
          ? 'Schedule or target changes apply from today forward. Past records stay protected.'
          : 'Define a clear, repeatable practice.'
      }
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-[13px]">
            {error}
          </div>
        )}

        {/* Name & Description */}
        <div className="space-y-3.5">
          <div>
            <label htmlFor="habit-name" className="ritual-label mb-1.5 block">
              Habit name *
            </label>
            <input
              id="habit-name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Deep Reading, Morning Run, Hydration"
              className="ritual-input w-full px-3.5 py-2 text-[14px]"
            />
          </div>

          <div>
            <label htmlFor="habit-desc" className="ritual-label mb-1.5 block">
              Description
            </label>
            <input
              id="habit-desc"
              type="text"
              maxLength={400}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief intention or cue (optional)"
              className="ritual-input w-full px-3.5 py-2 text-[13.5px]"
            />
          </div>
        </div>

        {/* Category */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="ritual-label">Category</label>
            <button
              type="button"
              onClick={() => setShowAddCategory((s) => !s)}
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Plus className="h-3 w-3" />
              <span>Custom</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {allCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-md border px-2.5 py-1 text-[12.5px] transition-colors ${
                  category === cat
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] font-medium text-[var(--accent-contrast)]'
                    : 'border-[var(--border-color)] bg-[var(--bg-main)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          {showAddCategory && (
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                maxLength={40}
                value={newCategoryInput}
                onChange={(e) => setNewCategoryInput(e.target.value)}
                placeholder="New category name"
                className="ritual-input flex-1 px-3 py-1.5 text-[13px]"
              />
              <button
                type="button"
                onClick={handleAddCustomCategory}
                className="ritual-btn-secondary px-3 py-1.5 text-[12.5px]"
              >
                Add
              </button>
            </div>
          )}
        </div>

        {/* Icon Selection */}
        <div>
          <label className="ritual-label mb-1.5 block">Icon</label>
          <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-10">
            {HABIT_ICON_LIST.map(({ key, Icon, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setIcon(key)}
                title={label}
                aria-label={label}
                className={`flex h-9 w-full items-center justify-center rounded-lg border transition-colors ${
                  icon === key
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'border-[var(--border-color)] bg-[var(--bg-main)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={1.85} />
              </button>
            ))}
          </div>
        </div>

        {/* Frequency */}
        <div>
          <label className="ritual-label mb-1.5 block">Frequency</label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'daily', label: 'Every day' },
                { id: 'weekdays', label: 'Selected days' },
                { id: 'custom_weekly', label: 'Days / week' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFrequencyType(opt.id)}
                className={`rounded-lg border px-3 py-2 text-[12.5px] font-medium transition-colors ${
                  frequencyType === opt.id
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'border-[var(--border-color)] bg-[var(--bg-main)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {frequencyType === 'weekdays' && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {WEEKDAY_SHORT.map((lbl, idx) => {
                const active = scheduledDays.includes(idx);
                return (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => toggleWeekday(idx)}
                    className={`h-8 w-11 rounded-md border text-[12px] font-medium transition-colors ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                        : 'border-[var(--border-color)] bg-[var(--bg-main)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
          )}

          {frequencyType === 'custom_weekly' && (
            <div className="mt-2.5 flex items-center gap-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] px-3.5 py-2.5">
              <span className="text-[13px] text-[var(--text-secondary)]">Target days per week:</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setDaysPerWeek(n)}
                    className={`h-7 w-7 rounded-md text-[12.5px] font-medium transition-colors ${
                      daysPerWeek === n
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                        : 'bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Target Type & Value */}
        <div>
          <label className="ritual-label mb-1.5 block">Target type</label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'binary', label: 'Simple check' },
                { id: 'numeric', label: 'Numeric goal' },
                { id: 'duration', label: 'Duration' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleTargetTypeChange(opt.id)}
                className={`rounded-lg border px-3 py-2 text-[12.5px] font-medium transition-colors ${
                  targetType === opt.id
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                    : 'border-[var(--border-color)] bg-[var(--bg-main)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {targetType !== 'binary' && (
            <div className="mt-2.5 grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="target-val" className="ritual-label mb-1 block">
                  Target value
                </label>
                <input
                  id="target-val"
                  type="number"
                  min={1}
                  step="any"
                  required
                  value={targetValue}
                  onChange={(e) => setTargetValue(Number(e.target.value))}
                  className="ritual-input w-full px-3 py-2 text-[13.5px] tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="target-unit" className="ritual-label mb-1 block">
                  Unit
                </label>
                <input
                  id="target-unit"
                  type="text"
                  maxLength={30}
                  value={targetUnit}
                  onChange={(e) => setTargetUnit(e.target.value)}
                  placeholder={targetType === 'duration' ? 'minutes / hours' : 'litres / steps / pages'}
                  className="ritual-input w-full px-3 py-2 text-[13.5px]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Start Date & Reminder */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="habit-start" className="ritual-label mb-1.5 block">
              Start date
            </label>
            <input
              id="habit-start"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="ritual-input w-full px-3 py-2 text-[13.5px]"
            />
          </div>
          <div>
            <label htmlFor="habit-reminder" className="ritual-label mb-1.5 block">
              Reminder (optional)
            </label>
            <input
              id="habit-reminder"
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="ritual-input w-full px-3 py-2 text-[13.5px]"
            />
          </div>
        </div>

        {/* Notes */}
        <div>
          <label htmlFor="habit-notes" className="ritual-label mb-1.5 block">
            Notes (optional)
          </label>
          <textarea
            id="habit-notes"
            rows={2}
            maxLength={1000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Implementation cues, rules, or helpful context..."
            className="ritual-input w-full resize-none px-3.5 py-2 text-[13.5px]"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-color)] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="ritual-btn-secondary px-4 py-2 text-[13.5px]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="ritual-btn-primary inline-flex items-center gap-2 px-5 py-2 text-[13.5px]"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{habit ? 'Save changes' : 'Create habit'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
