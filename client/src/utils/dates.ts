import { DateFormatPreference, TimeFormatPreference } from '../types/ritual';

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function getLocalTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateUTC(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatDateUTC(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, delta: number): string {
  const dt = parseDateUTC(dateStr);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return formatDateUTC(dt);
}

export function getDayOfWeek(dateStr: string): number {
  return parseDateUTC(dateStr).getUTCDay();
}

export function getWeekStart(dateStr: string, firstDayOfWeek: 0 | 1 = 1): string {
  const dow = getDayOfWeek(dateStr);
  const diff = (dow - firstDayOfWeek + 7) % 7;
  return addDays(dateStr, -diff);
}

export function getWeekDates(dateStr: string, firstDayOfWeek: 0 | 1 = 1): string[] {
  const start = getWeekStart(dateStr, firstDayOfWeek);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function getMonthDates(year: number, month1Based: number): string[] {
  const days = new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
  const mm = String(month1Based).padStart(2, '0');
  return Array.from({ length: days }, (_, i) => `${year}-${mm}-${String(i + 1).padStart(2, '0')}`);
}

export function formatDisplayDate(
  dateStr: string,
  format: DateFormatPreference = 'MMM d, yyyy'
): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dd = String(d).padStart(2, '0');
  const mm = String(m).padStart(2, '0');

  switch (format) {
    case 'dd/MM/yyyy':
      return `${dd}/${mm}/${y}`;
    case 'MM/dd/yyyy':
      return `${mm}/${dd}/${y}`;
    case 'yyyy-MM-dd':
      return `${y}-${mm}-${dd}`;
    case 'MMM d, yyyy':
    default:
      return `${MONTH_SHORT[m - 1]} ${d}, ${y}`;
  }
}

export function formatFullDateLong(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dow = getDayOfWeek(dateStr);
  return `${WEEKDAY_NAMES[dow]}, ${MONTH_NAMES[m - 1]} ${d}, ${y}`;
}

export function formatTimeDisplay(
  time24: string,
  format: TimeFormatPreference = '12h'
): string {
  if (!time24 || !time24.includes(':')) return '';
  if (format === '24h') return time24;
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${period}`;
}

export function getDynamicGreeting(): { greeting: string; subtitle: string } {
  const hour = new Date().getHours();
  if (hour < 12) {
    return {
      greeting: 'Good morning.',
      subtitle: 'Make today count. One habit at a time.',
    };
  }
  if (hour < 17) {
    return {
      greeting: 'Good afternoon.',
      subtitle: 'Steady execution compounds into lasting change.',
    };
  }
  return {
    greeting: 'Good evening.',
    subtitle: 'Close the day with intention and consistency.',
  };
}

export function formatFrequencyLabel(
  frequencyType: 'daily' | 'weekdays' | 'custom_weekly',
  scheduledDays: number[],
  daysPerWeek: number
): string {
  if (frequencyType === 'daily') return 'Every day';
  if (frequencyType === 'custom_weekly') {
    return `${daysPerWeek} day${daysPerWeek === 1 ? '' : 's'} / week`;
  }
  if (!scheduledDays || scheduledDays.length === 0) return 'Custom days';
  if (scheduledDays.length === 7) return 'Every day';
  if (
    scheduledDays.length === 5 &&
    [1, 2, 3, 4, 5].every((d) => scheduledDays.includes(d))
  ) {
    return 'Weekdays';
  }
  if (scheduledDays.length === 2 && scheduledDays.includes(0) && scheduledDays.includes(6)) {
    return 'Weekends';
  }
  return scheduledDays.map((d) => WEEKDAY_SHORT[d]).join(', ');
}

export function formatTargetLabel(
  targetType: 'binary' | 'numeric' | 'duration',
  targetValue: number,
  targetUnit: string
): string {
  if (targetType === 'binary') return 'Complete';
  return `${targetValue}${targetUnit ? ` ${targetUnit}` : ''}`;
}
