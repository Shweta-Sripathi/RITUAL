import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Info,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { analyticsApi } from '../services/api';
import { MonthlyAnalytics, OverallAnalytics, WeeklyAnalytics } from '../types/ritual';
import { useAuth } from '../contexts/AuthContext';
import {
  addDays,
  formatDisplayDate,
  getLocalTodayStr,
  MONTH_NAMES,
} from '../utils/dates';
import { Skeleton } from '../components/common/LoadingStates';
import { ContributionHeatmap } from '../components/tracker/ContributionHeatmap';
import { DailyActivityDrawer } from '../components/tracker/DailyActivityDrawer';

type AnalyticsTab = 'weekly' | 'monthly' | 'overall';

function MonoTooltip({
  active,
  payload,
  label,
  suffix = '',
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number }>;
  label?: string | number;
  suffix?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-2 text-[12px] shadow-[var(--shadow-md)]">
      {label !== undefined && (
        <p className="mb-1 font-medium text-[var(--text-primary)]">{label}</p>
      )}
      {payload.map((entry, idx) => (
        <p key={idx} className="text-[var(--text-secondary)] tabular-nums">
          {entry.name}:{' '}
          <strong className="font-semibold text-[var(--text-primary)]">
            {entry.value}
            {suffix}
          </strong>
        </p>
      ))}
    </div>
  );
}

const DONUT_COLORS = ['var(--chart-1)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-2)'];

export function AnalyticsPage() {
  const { preferences, dataVersion } = useAuth();
  const today = getLocalTodayStr();
  const currentYear = Number(today.slice(0, 4));
  const currentMonth = Number(today.slice(5, 7));

  const [tab, setTab] = useState<AnalyticsTab>('weekly');
  const [weekAnchor, setWeekAnchor] = useState(today);
  const [monthYear, setMonthYear] = useState(currentYear);
  const [monthNum, setMonthNum] = useState(currentMonth);

  const [weekly, setWeekly] = useState<WeeklyAnalytics | null>(null);
  const [monthly, setMonthly] = useState<MonthlyAnalytics | null>(null);
  const [overall, setOverall] = useState<OverallAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);

    if (tab === 'weekly') {
      analyticsApi
        .weekly(weekAnchor)
        .then((res) => {
          if (active) setWeekly(res);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else if (tab === 'monthly') {
      analyticsApi
        .monthly(monthYear, monthNum)
        .then((res) => {
          if (active) setMonthly(res);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      analyticsApi
        .overall()
        .then((res) => {
          if (active) setOverall(res);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [tab, weekAnchor, monthYear, monthNum, dataVersion]);

  const shiftMonth = (delta: number) => {
    let m = monthNum + delta;
    let y = monthYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setMonthNum(m);
    setMonthYear(y);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="ritual-label">Performance Intelligence</p>
          <h1 className="mt-1 font-display text-[28px] font-semibold tracking-[-0.025em]">
            Analytics
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            Every metric is computed directly from your historical habit records.
          </p>
        </div>

        {/* View Tabs */}
        <div className="inline-flex rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-0.5">
          {(
            [
              { id: 'weekly', label: 'Weekly' },
              { id: 'monthly', label: 'Monthly' },
              { id: 'overall', label: 'Overall' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-md px-4 py-1.5 text-[13px] font-medium transition-colors ${
                tab === item.id
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Period Navigation Bar */}
      {tab === 'weekly' && weekly && (
        <div className="flex items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-4 py-3">
          <button
            type="button"
            onClick={() => setWeekAnchor(addDays(weekAnchor, -7))}
            className="ritual-btn-secondary flex h-8 w-8 items-center justify-center"
            aria-label="Previous week"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="text-center">
            <p className="font-display text-[14.5px] font-semibold tabular-nums">
              {formatDisplayDate(weekly.weekStart, preferences.dateFormat)} &mdash;{' '}
              {formatDisplayDate(weekly.weekEnd, preferences.dateFormat)}
            </p>
          </div>
          <button
            type="button"
            disabled={weekly.weekEnd >= today}
            onClick={() => setWeekAnchor(addDays(weekAnchor, 7))}
            className="ritual-btn-secondary flex h-8 w-8 items-center justify-center"
            aria-label="Next week"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {tab === 'monthly' && (
        <div className="flex items-center justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-4 py-3">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="ritual-btn-secondary flex h-8 w-8 items-center justify-center"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="font-display text-[15px] font-semibold tabular-nums">
            {MONTH_NAMES[monthNum - 1]} {monthYear}
          </p>
          <button
            type="button"
            disabled={monthYear > currentYear || (monthYear === currentYear && monthNum >= currentMonth)}
            onClick={() => shiftMonth(1)}
            className="ritual-btn-secondary flex h-8 w-8 items-center justify-center"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Skeleton className="h-72" />
            <Skeleton className="h-72" />
          </div>
        </div>
      ) : (
        <>
          {/* ================= WEEKLY ANALYTICS ================= */}
          {tab === 'weekly' && weekly && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="ritual-card p-5">
                  <p className="ritual-label">Weekly Completion</p>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="font-display text-[30px] font-bold tabular-nums">
                      {weekly.completionRate}%
                    </span>
                    {weekly.deltaVsPreviousWeek !== null && (
                      <span className="inline-flex items-center gap-0.5 text-[12px] text-[var(--text-secondary)] tabular-nums">
                        {weekly.deltaVsPreviousWeek >= 0 ? (
                          <TrendingUp className="h-3.5 w-3.5" />
                        ) : (
                          <TrendingDown className="h-3.5 w-3.5" />
                        )}
                        {weekly.deltaVsPreviousWeek > 0 ? '+' : ''}
                        {weekly.deltaVsPreviousWeek}%
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
                    vs {weekly.prevCompletionRate}% previous week
                  </p>
                </div>

                <div className="ritual-card p-5">
                  <p className="ritual-label">Occurrences</p>
                  <p className="mt-2 font-display text-[30px] font-bold tabular-nums">
                    {weekly.totalCompleted}
                    <span className="ml-1 text-[14px] font-normal text-[var(--text-secondary)]">
                      /{weekly.totalScheduled}
                    </span>
                  </p>
                  <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
                    {weekly.totalSkipped} skipped this week
                  </p>
                </div>

                <div className="ritual-card p-5">
                  <p className="ritual-label">Best / Lowest Day</p>
                  <p className="mt-2 font-display text-[19px] font-semibold">
                    {weekly.bestDay ? `${weekly.bestDay.fullDayName} (${weekly.bestDay.percentage}%)` : '—'}
                  </p>
                  <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
                    Lowest:{' '}
                    {weekly.lowestDay
                      ? `${weekly.lowestDay.fullDayName} (${weekly.lowestDay.percentage}%)`
                      : '—'}
                  </p>
                </div>

                <div className="ritual-card p-5">
                  <p className="ritual-label">Top Habit</p>
                  <p className="mt-2 truncate font-display text-[19px] font-semibold">
                    {weekly.mostConsistentHabit ? weekly.mostConsistentHabit.name : '—'}
                  </p>
                  <p className="mt-1.5 truncate text-[12px] text-[var(--text-secondary)]">
                    {weekly.leastConsistentHabit
                      ? `Needs attention: ${weekly.leastConsistentHabit.name} (${weekly.leastConsistentHabit.completionRate}%)`
                      : weekly.mostConsistentHabit
                      ? `${weekly.mostConsistentHabit.completionRate}% completion`
                      : 'No scheduled habits'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Daily completion line chart */}
                <div className="ritual-card p-5">
                  <p className="ritual-label">Daily Completion Rate</p>
                  <h3 className="mt-0.5 mb-4 font-display text-[15.5px] font-semibold">
                    7-day consistency curve
                  </h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={weekly.dailyPerformance.map((d) => ({
                          day: d.dayLabel,
                          Rate: d.isFuture ? null : d.percentage,
                        }))}
                        margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="weeklyFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.18} />
                            <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                        <XAxis
                          dataKey="day"
                          tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `${v}%`}
                        />
                        <Tooltip content={<MonoTooltip suffix="%" />} />
                        <Area
                          type="monotone"
                          dataKey="Rate"
                          stroke="var(--chart-1)"
                          strokeWidth={2}
                          fill="url(#weeklyFill)"
                          dot={{ r: 3.5, fill: 'var(--chart-1)', strokeWidth: 0 }}
                          connectNulls={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Completed vs Skipped Bar Chart */}
                <div className="ritual-card p-5">
                  <p className="ritual-label">Completed vs Skipped</p>
                  <h3 className="mt-0.5 mb-4 font-display text-[15.5px] font-semibold">
                    Daily execution volume
                  </h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={weekly.dailyPerformance.map((d) => ({
                          day: d.dayLabel,
                          Completed: d.completed,
                          Skipped: d.skipped,
                        }))}
                        margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                      >
                        <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                        <XAxis
                          dataKey="day"
                          tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip content={<MonoTooltip />} />
                        <Bar dataKey="Completed" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={26} />
                        <Bar dataKey="Skipped" fill="var(--chart-3)" radius={[4, 4, 0, 0]} maxBarSize={26} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Habit-wise Weekly Performance */}
              <div className="ritual-card p-5">
                <p className="ritual-label">Habit-Wise Performance</p>
                <h3 className="mt-0.5 mb-4 font-display text-[15.5px] font-semibold">
                  Consistency by habit this week
                </h3>
                {weekly.habitPerformance.length === 0 ? (
                  <p className="py-10 text-center text-[13px] text-[var(--text-muted)]">
                    No scheduled habits in this week.
                  </p>
                ) : (
                  <div
                    className="w-full"
                    style={{ height: `${Math.max(180, weekly.habitPerformance.length * 42)}px` }}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        layout="vertical"
                        data={weekly.habitPerformance.map((h) => ({
                          name: h.name,
                          Rate: h.completionRate,
                        }))}
                        margin={{ top: 0, right: 20, left: 10, bottom: 0 }}
                      >
                        <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" horizontal={false} />
                        <XAxis
                          type="number"
                          domain={[0, 100]}
                          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `${v}%`}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={130}
                          tick={{ fill: 'var(--text-primary)', fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip content={<MonoTooltip suffix="%" />} />
                        <Bar dataKey="Rate" fill="var(--chart-1)" radius={[0, 4, 4, 0]} barSize={18} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= MONTHLY ANALYTICS ================= */}
          {tab === 'monthly' && monthly && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="ritual-card p-5">
                  <p className="ritual-label">Monthly Rate</p>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="font-display text-[30px] font-bold tabular-nums">
                      {monthly.completionRate}%
                    </span>
                    {monthly.deltaVsPreviousMonth !== null && (
                      <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                        {monthly.deltaVsPreviousMonth > 0 ? '+' : ''}
                        {monthly.deltaVsPreviousMonth}%
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
                    vs {monthly.prevCompletionRate}% previous month
                  </p>
                </div>

                <div className="ritual-card p-5">
                  <p className="ritual-label">Completions / Skips</p>
                  <p className="mt-2 font-display text-[30px] font-bold tabular-nums">
                    {monthly.totalCompleted}
                    <span className="ml-1.5 text-[14px] font-normal text-[var(--text-secondary)]">
                      / {monthly.totalSkipped} skipped
                    </span>
                  </p>
                  <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
                    Out of {monthly.totalScheduled} scheduled
                  </p>
                </div>

                <div className="ritual-card p-5">
                  <p className="ritual-label">Avg. Daily Consistency</p>
                  <p className="mt-2 font-display text-[30px] font-bold tabular-nums">
                    {monthly.averageDailyConsistency}%
                  </p>
                  <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
                    Across evaluated days in {MONTH_NAMES[monthly.month - 1]}
                  </p>
                </div>

                <div className="ritual-card p-5">
                  <p className="ritual-label">Best / Lowest Day</p>
                  <p className="mt-2 font-display text-[19px] font-semibold tabular-nums">
                    {monthly.bestDay
                      ? `${MONTH_NAMES[monthly.month - 1].slice(0, 3)} ${monthly.bestDay.dayNumber} (${monthly.bestDay.percentage}%)`
                      : '—'}
                  </p>
                  <p className="mt-1.5 text-[12px] text-[var(--text-secondary)] tabular-nums">
                    Lowest:{' '}
                    {monthly.lowestDay
                      ? `${MONTH_NAMES[monthly.month - 1].slice(0, 3)} ${monthly.lowestDay.dayNumber} (${monthly.lowestDay.percentage}%)`
                      : '—'}
                  </p>
                </div>
              </div>

              {/* Monthly Trend Line Chart */}
              <div className="ritual-card p-5">
                <p className="ritual-label">Monthly Consistency Trend</p>
                <h3 className="mt-0.5 mb-4 font-display text-[15.5px] font-semibold">
                  Day-by-day completion percentage
                </h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={monthly.dailyPerformance.map((d) => ({
                        day: d.dayNumber,
                        Rate: d.isFuture ? null : d.percentage,
                      }))}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="monthlyFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.16} />
                          <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.01} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                      <XAxis
                        dataKey="day"
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <Tooltip content={<MonoTooltip suffix="%" />} />
                      <Area
                        type="monotone"
                        dataKey="Rate"
                        stroke="var(--chart-1)"
                        strokeWidth={2}
                        fill="url(#monthlyFill)"
                        connectNulls={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Habit-wise Horizontal Bar */}
                <div className="ritual-card p-5 lg:col-span-7">
                  <p className="ritual-label">Habit-Wise Performance</p>
                  <h3 className="mt-0.5 mb-4 font-display text-[15.5px] font-semibold">
                    Monthly completion rate by habit
                  </h3>
                  {monthly.habitPerformance.length === 0 ? (
                    <p className="py-12 text-center text-[13px] text-[var(--text-muted)]">
                      No habit occurrences recorded for this month.
                    </p>
                  ) : (
                    <div
                      className="w-full"
                      style={{ height: `${Math.max(200, monthly.habitPerformance.length * 40)}px` }}
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          layout="vertical"
                          data={monthly.habitPerformance.map((h) => ({
                            name: h.name,
                            Rate: h.completionRate,
                          }))}
                          margin={{ top: 0, right: 20, left: 10, bottom: 0 }}
                        >
                          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" horizontal={false} />
                          <XAxis
                            type="number"
                            domain={[0, 100]}
                            tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v) => `${v}%`}
                          />
                          <YAxis
                            type="category"
                            dataKey="name"
                            width={120}
                            tick={{ fill: 'var(--text-primary)', fontSize: 12 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip content={<MonoTooltip suffix="%" />} />
                          <Bar dataKey="Rate" fill="var(--chart-1)" radius={[0, 4, 4, 0]} barSize={18} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* Completion Distribution Donut */}
                <div className="ritual-card flex flex-col justify-between p-5 lg:col-span-5">
                  <div>
                    <p className="ritual-label">Outcome Distribution</p>
                    <h3 className="mt-0.5 font-display text-[15.5px] font-semibold">
                      Scheduled occurrence breakdown
                    </h3>
                  </div>
                  {monthly.distribution.length === 0 ? (
                    <p className="py-14 text-center text-[13px] text-[var(--text-muted)]">
                      No occurrences in this month.
                    </p>
                  ) : (
                    <>
                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={monthly.distribution}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={56}
                              outerRadius={82}
                              paddingAngle={2}
                              stroke="none"
                            >
                              {monthly.distribution.map((entry, idx) => (
                                <Cell
                                  key={entry.name}
                                  fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                                />
                              ))}
                            </Pie>
                            <Tooltip content={<MonoTooltip />} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-color)] pt-3 text-[12px]">
                        {monthly.distribution.map((d, idx) => (
                          <div key={d.name} className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                              <span
                                className="h-2.5 w-2.5 rounded-[2px]"
                                style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                              />
                              {d.name}
                            </span>
                            <span className="font-display font-semibold tabular-nums">{d.value}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================= OVERALL ANALYTICS ================= */}
          {tab === 'overall' && overall && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="ritual-card p-5">
                  <p className="ritual-label">Overall Completion</p>
                  <p className="mt-2 font-display text-[30px] font-bold tabular-nums">
                    {overall.overallCompletionRate}%
                  </p>
                  <p className="mt-1.5 text-[12px] text-[var(--text-secondary)] tabular-nums">
                    {overall.totalCompleted} completed &middot; {overall.totalSkipped} skipped
                  </p>
                </div>

                <div className="ritual-card p-5">
                  <div className="flex items-center justify-between">
                    <p className="ritual-label">Streaks</p>
                    <span title={overall.streakCriteriaExplanation}>
                      <Info className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    </span>
                  </div>
                  <p className="mt-2 font-display text-[30px] font-bold tabular-nums">
                    {overall.currentStreak}d
                    <span className="ml-2 text-[14px] font-normal text-[var(--text-secondary)]">
                      / {overall.longestStreak}d best
                    </span>
                  </p>
                  <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
                    Current vs longest active streak
                  </p>
                </div>

                <div className="ritual-card p-5">
                  <p className="ritual-label">Habits Portfolio</p>
                  <p className="mt-2 font-display text-[30px] font-bold tabular-nums">
                    {overall.totalHabitsCreated}
                  </p>
                  <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
                    {overall.activeHabitsCount} active &middot; {overall.archivedHabitsCount} archived
                  </p>
                </div>

                <div className="ritual-card p-5">
                  <p className="ritual-label">Strongest Weekday</p>
                  <p className="mt-2 font-display text-[22px] font-semibold">
                    {overall.bestWeekday ? overall.bestWeekday.fullDay : '—'}
                  </p>
                  <p className="mt-1.5 text-[12px] text-[var(--text-secondary)] tabular-nums">
                    {overall.bestWeekday
                      ? `${overall.bestWeekday.rate}% consistency (${overall.bestWeekday.completed}/${overall.bestWeekday.scheduled})`
                      : 'Log habits to identify patterns'}
                  </p>
                </div>
              </div>

              {/* Automated Pattern Insights */}
              <div className="ritual-card p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <p className="ritual-label">Behavioural Patterns</p>
                    <h3 className="mt-0.5 font-display text-[16px] font-semibold">
                      Data-driven insights
                    </h3>
                  </div>
                  <Sparkles className="h-4 w-4 text-[var(--text-secondary)]" />
                </div>

                {overall.insights.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[var(--border-color)] px-4 py-7 text-center text-[13px] text-[var(--text-muted)]">
                    Keep logging your habits over several days — RITUAL only surfaces pattern
                    insights once there is enough real data to support them.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {overall.insights.map((ins) => (
                      <div
                        key={ins.id}
                        className="flex items-start justify-between gap-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-4"
                      >
                        <div>
                          <p className="text-[13.5px] font-medium text-[var(--text-primary)]">
                            {ins.title}
                          </p>
                          <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                            {ins.detail}
                          </p>
                        </div>
                        {ins.metric && (
                          <span className="shrink-0 rounded-md border border-[var(--border-color)] bg-[var(--bg-card)] px-2.5 py-1 font-display text-[13px] font-bold tabular-nums">
                            {ins.metric}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Most / Least consistent highlights */}
              {(overall.mostConsistentHabit || overall.leastConsistentHabit) && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {overall.mostConsistentHabit && (
                    <div className="ritual-card flex items-center justify-between p-5">
                      <div>
                        <p className="ritual-label">Most Consistent Habit</p>
                        <p className="mt-1.5 font-display text-[19px] font-semibold">
                          {overall.mostConsistentHabit.name}
                        </p>
                        <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                          {overall.mostConsistentHabit.category} &middot;{' '}
                          {overall.mostConsistentHabit.totalCompleted} completions
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="font-display text-[26px] font-bold tabular-nums">
                          {overall.mostConsistentHabit.completionRate}%
                        </span>
                        <p className="inline-flex items-center justify-end gap-1 text-[11.5px] text-[var(--text-muted)]">
                          <Flame className="h-3 w-3" />
                          {overall.mostConsistentHabit.currentStreak}d
                        </p>
                      </div>
                    </div>
                  )}

                  {overall.leastConsistentHabit && (
                    <div className="ritual-card flex items-center justify-between p-5">
                      <div>
                        <p className="ritual-label">Needs Attention</p>
                        <p className="mt-1.5 font-display text-[19px] font-semibold">
                          {overall.leastConsistentHabit.name}
                        </p>
                        <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                          {overall.leastConsistentHabit.category} &middot;{' '}
                          {overall.leastConsistentHabit.totalCompleted} completions
                        </p>
                      </div>
                      <span className="font-display text-[26px] font-bold tabular-nums text-[var(--text-secondary)]">
                        {overall.leastConsistentHabit.completionRate}%
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Historical 12-month Trend + Weekday Performance */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="ritual-card p-5">
                  <p className="ritual-label">12-Month Trajectory</p>
                  <h3 className="mt-0.5 mb-4 font-display text-[15.5px] font-semibold">
                    Historical consistency trend
                  </h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={overall.monthlyTrend.map((m) => ({
                          month: m.label,
                          Rate: m.completionRate,
                        }))}
                        margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="overallFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.18} />
                            <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                        <XAxis
                          dataKey="month"
                          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `${v}%`}
                        />
                        <Tooltip content={<MonoTooltip suffix="%" />} />
                        <Area
                          type="monotone"
                          dataKey="Rate"
                          stroke="var(--chart-1)"
                          strokeWidth={2}
                          fill="url(#overallFill)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="ritual-card p-5">
                  <p className="ritual-label">Weekday Rhythm</p>
                  <h3 className="mt-0.5 mb-4 font-display text-[15.5px] font-semibold">
                    Completion rate by day of week
                  </h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={overall.weekdayPerformance.map((w) => ({
                          day: w.day,
                          Rate: w.rate,
                        }))}
                        margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                      >
                        <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                        <XAxis
                          dataKey="day"
                          tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `${v}%`}
                        />
                        <Tooltip content={<MonoTooltip suffix="%" />} />
                        <Bar dataKey="Rate" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={32} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Full Yearly Heatmap */}
              <ContributionHeatmap
                data={overall.heatmap}
                year={overall.heatmap.year}
                onSelectDate={(d) => setSelectedDate(d)}
              />
            </div>
          )}
        </>
      )}

      <DailyActivityDrawer date={selectedDate} onClose={() => setSelectedDate(null)} />
    </div>
  );
}
