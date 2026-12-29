import mongoose, { Schema, Document, Types } from 'mongoose';

export type ReflectionPeriodType = 'daily' | 'weekly' | 'monthly';

export interface IReflectionFields {
  // Daily
  wentWell?: string;
  couldImprove?: string;
  notes?: string;
  // Weekly
  achievements?: string;
  challenges?: string;
  habitsAttention?: string;
  nextWeekPlans?: string;
  // Monthly
  progress?: string;
  improvements?: string;
  inconsistencies?: string;
  futureGoals?: string;
}

export interface IReflection extends Document {
  userId: Types.ObjectId;
  periodType: ReflectionPeriodType;
  periodKey: string; // Daily: YYYY-MM-DD, Weekly: YYYY-MM-DD (week start), Monthly: YYYY-MM
  fields: IReflectionFields;
  rating: number | null; // optional 1-5 calm self-rating
  createdAt: Date;
  updatedAt: Date;
}

const ReflectionSchema = new Schema<IReflection>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    periodType: { type: String, enum: ['daily', 'weekly', 'monthly'], required: true },
    periodKey: { type: String, required: true },
    fields: {
      wentWell: { type: String, default: '' },
      couldImprove: { type: String, default: '' },
      notes: { type: String, default: '' },
      achievements: { type: String, default: '' },
      challenges: { type: String, default: '' },
      habitsAttention: { type: String, default: '' },
      nextWeekPlans: { type: String, default: '' },
      progress: { type: String, default: '' },
      improvements: { type: String, default: '' },
      inconsistencies: { type: String, default: '' },
      futureGoals: { type: String, default: '' },
    },
    rating: { type: Number, min: 1, max: 5, default: null },
  },
  { timestamps: true }
);

ReflectionSchema.index({ userId: 1, periodType: 1, periodKey: 1 }, { unique: true });

export const Reflection = mongoose.model<IReflection>('Reflection', ReflectionSchema);
