import mongoose, { Schema, Document, Types } from 'mongoose';

export type HabitRecordStatus = 'completed' | 'skipped' | 'pending';

export interface IHabitRecord extends Document {
  userId: Types.ObjectId;
  habitId: Types.ObjectId;
  date: string; // YYYY-MM-DD
  status: HabitRecordStatus;
  progress: number;
  targetSnapshot: number;
  note: string;
  createdAt: Date;
  updatedAt: Date;
}

const HabitRecordSchema = new Schema<IHabitRecord>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    habitId: { type: Schema.Types.ObjectId, ref: 'Habit', required: true, index: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    status: {
      type: String,
      enum: ['completed', 'skipped', 'pending'],
      default: 'pending',
    },
    progress: { type: Number, default: 0, min: 0 },
    targetSnapshot: { type: Number, default: 1, min: 1 },
    note: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: true }
);

// Prevent duplicate daily records for a user + habit + date
HabitRecordSchema.index({ userId: 1, habitId: 1, date: 1 }, { unique: true });
HabitRecordSchema.index({ userId: 1, date: 1 });

export const HabitRecord = mongoose.model<IHabitRecord>('HabitRecord', HabitRecordSchema);
