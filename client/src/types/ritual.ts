export type ThemePreference = 'light' | 'dark' | 'system';
export type DateFormatPreference = 'MMM d, yyyy' | 'dd/MM/yyyy' | 'MM/dd/yyyy' | 'yyyy-MM-dd';
export type TimeFormatPreference = '12h' | '24h';
export type DefaultTrackerView = 'heatmap' | 'matrix' | 'weekly';
export type FrequencyType = 'daily' | 'weekdays' | 'custom_weekly';
export type TargetType = 'binary' | 'numeric' | 'duration';
export type HabitRecordStatus = 'completed' | 'skipped' | 'pending';
export type CellState = 'completed' | 'skipped' | 'pending' | 'missed' | 'not_scheduled';
export type ReflectionPeriodType = 'daily' | 'weekly' | 'monthly';

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl: string;
  createdAt?: string;
}

export interface UserPreferences {
  theme: ThemePreference;
  firstDayOfWeek: 0 | 1;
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
}

export interface ScheduleSnapshot {
  effectiveFrom: string;
  frequencyType: FrequencyType;
  scheduledDays: number[];
  daysPerWeek: number;
  targetType: TargetType;
  targetValue: number;
  targetUnit: string;
}

export interface StreakInterval {
  startDate: string;
  endDate: string;
  length: number;
}

export interface HabitStats {
  habitId: string;
  currentStreak: number;
  longestStreak: number;
  totalCompleted: number;
  totalSkipped: number;
  totalScheduled: number;
  completionRate: number;
  streakHistory: StreakInterval[];
}

export interface Habit {
  id: string;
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
  startDate: string;
  reminderTime: string;
  notes: string;
  archived: boolean;
  archivedAt: string | null;
  order: number;
  scheduleHistory: ScheduleSnapshot[];
  stats?: HabitStats;
}

export interface HabitRecord {
  id?: string;
  habitId: string;
  date: string;
  status: HabitRecordStatus;
  progress: number;
  targetSnapshot: number;
  note: string;
}

export interface DaySummary {
  date: string;
  scheduled: number;
  completed: number;
  skipped: number;
  pending: number;
  missed: number;
  percentage: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface DayHabitItem {
  habit: Habit;
  state: CellState;
  snapshot: ScheduleSnapshot | null;
  record: HabitRecord | null;
}

export interface DayActivityResponse {
  date: string;
  isFuture: boolean;
  summary: DaySummary;
  items: DayHabitItem[];
}

export interface HabitPerformanceRow {
  habitId: string;
  name: string;
  category: string;
  icon: string;
  archived: boolean;
  scheduled: number;
  completed: number;
  skipped: number;
  missed: number;
  pending: number;
  completionRate: number;
}

export interface WeeklyAnalytics {
  weekStart: string;
  weekEnd: string;
  completionRate: number;
  totalCompleted: number;
  totalSkipped: number;
  totalScheduled: number;
  prevCompletionRate: number;
  deltaVsPreviousWeek: number | null;
  bestDay: (DaySummary & { dayLabel: string; fullDayName: string; isFuture: boolean }) | null;
  lowestDay: (DaySummary & { dayLabel: string; fullDayName: string; isFuture: boolean }) | null;
  mostConsistentHabit: HabitPerformanceRow | null;
  leastConsistentHabit: HabitPerformanceRow | null;
  dailyPerformance: Array<DaySummary & { dayLabel: string; fullDayName: string; isFuture: boolean }>;
  habitPerformance: HabitPerformanceRow[];
}

export interface MonthlyAnalytics {
  year: number;
  month: number;
  completionRate: number;
  totalCompleted: number;
  totalSkipped: number;
  totalScheduled: number;
  totalMissed: number;
  averageDailyConsistency: number;
  prevCompletionRate: number;
  deltaVsPreviousMonth: number | null;
  bestDay: (DaySummary & { dayNumber: number; isFuture: boolean }) | null;
  lowestDay: (DaySummary & { dayNumber: number; isFuture: boolean }) | null;
  mostConsistentHabit: HabitPerformanceRow | null;
  leastConsistentHabit: HabitPerformanceRow | null;
  dailyPerformance: Array<DaySummary & { dayNumber: number; isFuture: boolean }>;
  habitPerformance: HabitPerformanceRow[];
  distribution: Array<{ name: string; value: number }>;
}

export interface HeatmapData {
  year: number;
  days: DaySummary[];
  summary: {
    totalCompleted: number;
    totalScheduled: number;
    activeDays: number;
    perfectDays: number;
    completionRate: number;
  };
}

export interface OverallAnalytics {
  totalHabitsCreated: number;
  activeHabitsCount: number;
  archivedHabitsCount: number;
  totalCompleted: number;
  totalSkipped: number;
  totalScheduled: number;
  overallCompletionRate: number;
  currentStreak: number;
  longestStreak: number;
  streakCriteriaExplanation: string;
  mostConsistentHabit: {
    habitId: string;
    name: string;
    category: string;
    completionRate: number;
    totalCompleted: number;
    currentStreak: number;
  } | null;
  leastConsistentHabit: {
    habitId: string;
    name: string;
    category: string;
    completionRate: number;
    totalCompleted: number;
    currentStreak: number;
  } | null;
  bestWeekday: {
    dayIndex: number;
    day: string;
    fullDay: string;
    scheduled: number;
    completed: number;
    skipped: number;
    rate: number;
  } | null;
  weekdayPerformance: Array<{
    dayIndex: number;
    day: string;
    fullDay: string;
    scheduled: number;
    completed: number;
    skipped: number;
    rate: number;
  }>;
  monthlyTrend: Array<{
    key: string;
    label: string;
    completionRate: number;
    completed: number;
    scheduled: number;
    skipped: number;
  }>;
  insights: Array<{
    id: string;
    title: string;
    detail: string;
    metric?: string;
  }>;
  heatmap: HeatmapData;
}

export interface OverviewData {
  today: string;
  stats: {
    activeHabits: number;
    archivedHabits: number;
    todayCompletion: number;
    todayDeltaVsYesterday: number | null;
    currentStreak: number;
    longestStreak: number;
    streakCriteriaExplanation: string;
    overallConsistency: number;
    totalCompleted: number;
    totalScheduled: number;
  };
  dailyProgress: DaySummary;
  todaysHabits: DayHabitItem[];
  weeklySnapshot: WeeklyAnalytics;
  heatmapPreview: DaySummary[];
}

export interface ReflectionFields {
  wentWell?: string;
  couldImprove?: string;
  notes?: string;
  achievements?: string;
  challenges?: string;
  habitsAttention?: string;
  nextWeekPlans?: string;
  progress?: string;
  improvements?: string;
  inconsistencies?: string;
  futureGoals?: string;
}

export interface Reflection {
  id: string;
  periodType: ReflectionPeriodType;
  periodKey: string;
  fields: ReflectionFields;
  rating: number | null;
  createdAt?: string;
  updatedAt?: string;
}
