import mongoose, { Schema, Document, Types } from 'mongoose';

export type ThemePreference = 'light' | 'dark' | 'system';
export type DateFormatPreference = 'MMM d, yyyy' | 'dd/MM/yyyy' | 'MM/dd/yyyy' | 'yyyy-MM-dd';
export type TimeFormatPreference = '12h' | '24h';
export type DefaultTrackerView = 'heatmap' | 'matrix' | 'weekly';

export interface IUserPreference extends Document {
  userId: Types.ObjectId;
  theme: ThemePreference;
  firstDayOfWeek: 0 | 1; // 0 = Sunday, 1 = Monday
  dateFormat: DateFormatPreference;
  timeFormat: TimeFormatPreference;
  defaultTrackerView: DefaultTrackerView;
  notifications: {
    enabled: boolean;
    dailyDigestTime: string;
    streakReminders: boolean;
    weeklyReflectionReminder: boolean;
  };
  customCategories: string[];
  createdAt: Date;
  updatedAt: Date;
}

const UserPreferenceSchema = new Schema<IUserPreference>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    theme: { type: String, enum: ['light', 'dark', 'system'], default: 'light' },
    firstDayOfWeek: { type: Number, enum: [0, 1], default: 1 },
    dateFormat: {
      type: String,
      enum: ['MMM d, yyyy', 'dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd'],
      default: 'MMM d, yyyy',
    },
    timeFormat: { type: String, enum: ['12h', '24h'], default: '12h' },
    defaultTrackerView: {
      type: String,
      enum: ['heatmap', 'matrix', 'weekly'],
      default: 'matrix',
    },
    notifications: {
      enabled: { type: Boolean, default: true },
      dailyDigestTime: { type: String, default: '08:00' },
      streakReminders: { type: Boolean, default: true },
      weeklyReflectionReminder: { type: Boolean, default: true },
    },
    customCategories: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const UserPreference = mongoose.model<IUserPreference>(
  'UserPreference',
  UserPreferenceSchema
);
