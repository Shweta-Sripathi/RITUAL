import mongoose, { Schema, Document, Types } from 'mongoose';

export type FrequencyType = 'daily' | 'weekdays' | 'custom_weekly';
export type TargetType = 'binary' | 'numeric' | 'duration';

export interface IScheduleSnapshot {
  effectiveFrom: string; // YYYY-MM-DD
  frequencyType: FrequencyType;
  scheduledDays: number[]; // 0 (Sun) - 6 (Sat)
  daysPerWeek: number; // 1 - 7
  targetType: TargetType;
  targetValue: number;
  targetUnit: string;
}

export interface IHabit extends Document {
  userId: Types.ObjectId;
  name: string;
  description: string;
  category: string;
  icon: string;
  frequencyType: FrequencyType;
  scheduledDays: number[];
  daysPerWeek: number;
  targetType: TargetType;
  targetValue: number;
  targetUnit: string;
  startDate: string; // YYYY-MM-DD
  reminderTime: string;
  notes: string;
  archived: boolean;
  archivedAt: string | null;
  order: number;
  scheduleHistory: IScheduleSnapshot[];
  createdAt: Date;
  updatedAt: Date;
}

const ScheduleSnapshotSchema = new Schema<IScheduleSnapshot>(
  {
    effectiveFrom: { type: String, required: true },
    frequencyType: {
      type: String,
      enum: ['daily', 'weekdays', 'custom_weekly'],
      required: true,
    },
    scheduledDays: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] },
    daysPerWeek: { type: Number, default: 7, min: 1, max: 7 },
    targetType: { type: String, enum: ['binary', 'numeric', 'duration'], default: 'binary' },
    targetValue: { type: Number, default: 1, min: 1 },
    targetUnit: { type: String, default: '' },
  },
  { _id: false }
);

const HabitSchema = new Schema<IHabit>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, default: '', trim: true, maxlength: 400 },
    category: { type: String, default: 'Personal', trim: true, maxlength: 40 },
    icon: { type: String, default: 'target', trim: true },
    frequencyType: {
      type: String,
      enum: ['daily', 'weekdays', 'custom_weekly'],
      default: 'daily',
    },
    scheduledDays: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] },
    daysPerWeek: { type: Number, default: 7, min: 1, max: 7 },
    targetType: { type: String, enum: ['binary', 'numeric', 'duration'], default: 'binary' },
    targetValue: { type: Number, default: 1, min: 1 },
    targetUnit: { type: String, default: '', trim: true, maxlength: 30 },
    startDate: { type: String, required: true },
    reminderTime: { type: String, default: '' },
    notes: { type: String, default: '', maxlength: 1000 },
    archived: { type: Boolean, default: false, index: true },
    archivedAt: { type: String, default: null },
    order: { type: Number, default: 0 },
    scheduleHistory: { type: [ScheduleSnapshotSchema], default: [] },
  },
  { timestamps: true }
);

HabitSchema.index({ userId: 1, archived: 1, order: 1 });

export const Habit = mongoose.model<IHabit>('Habit', HabitSchema);
