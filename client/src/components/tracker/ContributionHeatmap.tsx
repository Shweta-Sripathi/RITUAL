import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { DaySummary, HeatmapData } from '../../types/ritual';
import {
  formatDisplayDate,
  formatFullDateLong,
  getDayOfWeek,
  getLocalTodayStr,
  MONTH_SHORT,
  WEEKDAY_SHORT,
} from '../../utils/dates';
import { useAuth } from '../../contexts/AuthContext';

interface ContributionHeatmapProps {
  data: HeatmapData | null;
  year: number;
  onYearChange?: (year: number) => void;
  onSelectDate?: (date: string) => void;
  compactHeader?: boolean;
}

export function ContributionHeatmap({
  data,
  year,
  onYearChange,
  onSelectDate,
  compactHeader = false,
}: ContributionHeatmapProps) {
  const { preferences } = useAuth();
  const [hovered, setHovered] = useState<DaySummary | null>(null);
  const today = getLocalTodayStr();
  const currentYear = Number(today.slice(0, 4));
  const firstDayOfWeek = preferences.firstDayOfWeek;

  // Build GitHub-style week columns
  const { weeks, monthLabels, rowLabels } = useMemo(() => {
    const days = data?.days || [];
    if (days.length === 0) {
      return {
        weeks: [] as Array<Array<DaySummary | null>>,
        monthLabels: [] as Array<{ colIndex: number; label: string }>,
        rowLabels: [] as string[],
      };
    }

    const firstDow = getDayOfWeek(days[0].date);
    const leadingNulls = (firstDow - firstDayOfWeek + 7) % 7;

    const padded: Array<DaySummary | null> = [
      ...Array.from({ length: leadingNulls }, () => null),
      ...days,
    ];
    while (padded.length % 7 !== 0) padded.push(null);

    const cols: Array<Array<DaySummary | null>> = [];
    for (let i = 0; i < padded.length; i += 7) {
      cols.push(padded.slice(i, i + 7));
    }

    const labels: Array<{ colIndex: number; label: string }> = [];
    let lastMonth = -1;
    cols.forEach((col, colIndex) => {
      const firstReal = col.find((d) => d !== null);
      if (!firstReal) return;
      const m = Number(firstReal.date.slice(5, 7)) - 1;
      if (m !== lastMonth) {
        // Avoid crowding adjacent month labels
        if (labels.length === 0 || colIndex - labels[labels.length - 1].colIndex >= 2) {
          labels.push({ colIndex, label: MONTH_SHORT[m] });
        }
        lastMonth = m;
      }
    });

    const rLabels = Array.from({ length: 7 }, (_, i) => {
      const dow = (firstDayOfWeek + i) % 7;
      return WEEKDAY_SHORT[dow];
    });

    return { weeks: cols, monthLabels: labels, rowLabels: rLabels };
  }, [data, firstDayOfWeek]);

  return (
    <div className="ritual-card p-5">
      {/* Header & Year Controls */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="ritual-label">Yearly Contribution Graph</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-display text-[18px] font-semibold tabular-nums">{year}</h2>
            {data && !compactHeader && (
              <p className="text-[12.5px] text-[var(--text-secondary)] tabular-nums">
                {data.summary.totalCompleted} completions &middot; {data.summary.activeDays} active
                days &middot; {data.summary.perfectDays} perfect days ({data.summary.completionRate}%)
              </p>
            )}
          </div>
        </div>

        {onYearChange && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onYearChange(year - 1)}
              className="ritual-btn-secondary flex h-8 w-8 items-center justify-center"
              aria-label="Previous year"
              title="Previous year"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                onYearChange(currentYear);
                onSelectDate?.(today);
              }}
              className="ritual-btn-secondary inline-flex h-8 items-center gap-1.5 px-3 text-[12px]"
              title="Jump to today"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Today</span>
            </button>
            <button
              type="button"
              disabled={year >= currentYear}
              onClick={() => onYearChange(year + 1)}
              className="ritual-btn-secondary flex h-8 w-8 items-center justify-center"
              aria-label="Next year"
              title="Next year"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Scrollable Heatmap Grid */}
      <div className="overflow-x-auto pb-2">
        <div className="inline-block min-w-max">
          {/* Month labels row */}
          <div className="mb-1.5 flex pl-9">
            <div
              className="relative h-4"
              style={{ width: `${weeks.length * 16}px` }}
            >
              {monthLabels.map((m) => (
                <span
                  key={`${m.label}-${m.colIndex}`}
                  className="absolute top-0 text-[10.5px] font-medium text-[var(--text-muted)]"
                  style={{ left: `${m.colIndex * 16}px` }}
                >
                  {m.label}
                </span>
              ))}
            </div>
          </div>

          <div className="flex">
            {/* Weekday labels */}
            <div className="mr-2 grid w-7 grid-rows-7 gap-[4px] text-[10px] text-[var(--text-muted)]">
              {rowLabels.map((lbl, idx) => (
                <span
                  key={lbl}
                  className="flex h-[12px] items-center justify-end pr-0.5 leading-none"
                >
                  {idx % 2 === 0 ? lbl : ''}
                </span>
              ))}
            </div>

            {/* Week columns */}
            <div className="flex gap-[4px]">
              {weeks.map((col, wIdx) => (
                <div key={wIdx} className="grid grid-rows-7 gap-[4px]">
                  {col.map((day, dIdx) => {
                    if (!day) {
                      return <div key={dIdx} className="h-[12px] w-[12px]" aria-hidden="true" />;
                    }
                    const isToday = day.date === today;
                    const isFuture = day.date > today;

                    return (
                      <button
                        key={day.date}
                        type="button"
                        onMouseEnter={() => setHovered(day)}
                        onMouseLeave={() => setHovered(null)}
                        onFocus={() => setHovered(day)}
                        onClick={() => onSelectDate?.(day.date)}
                        className={`h-[12px] w-[12px] rounded-[2.5px] transition-transform hover:scale-125 focus-visible:scale-125 ${
                          isToday ? 'ring-1 ring-[var(--accent-primary)] ring-offset-1 ring-offset-[var(--bg-card)]' : ''
                        } ${isFuture ? 'opacity-45' : ''}`}
                        style={{ backgroundColor: `var(--heat-${day.level})` }}
                        aria-label={`${day.date}: ${day.completed} of ${day.scheduled} completed (${day.percentage}%)`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Hover details bar + Legend */}
      <div className="mt-3 flex flex-col gap-2 border-t border-[var(--border-color)] pt-3 text-[12px] sm:flex-row sm:items-center sm:justify-between">
        <div className="min-h-[18px] text-[var(--text-secondary)]">
          {hovered ? (
            <span className="tabular-nums">
              <strong className="font-medium text-[var(--text-primary)]">
                {formatFullDateLong(hovered.date)}
              </strong>{' '}
              &mdash;{' '}
              {hovered.date > today
                ? 'Upcoming date'
                : hovered.scheduled === 0
                ? 'No habits scheduled'
                : `${hovered.completed}/${hovered.scheduled} completed (${hovered.percentage}%)${
                    hovered.skipped > 0 ? ` · ${hovered.skipped} skipped` : ''
                  }`}
            </span>
          ) : (
            <span className="text-[var(--text-muted)]">
              Hover a square for details &middot; Click any date to inspect or update records (
              {formatDisplayDate(today, preferences.dateFormat)})
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((lvl) => (
            <span
              key={lvl}
              className="h-3 w-3 rounded-[2.5px]"
              style={{ backgroundColor: `var(--heat-${lvl})` }}
              title={
                lvl === 0
                  ? '0%'
                  : lvl === 1
                  ? '1–25%'
                  : lvl === 2
                  ? '26–50%'
                  : lvl === 3
                  ? '51–79%'
                  : '80–100%'
              }
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
