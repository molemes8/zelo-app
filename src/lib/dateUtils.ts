const PT_BR_MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

const PT_BR_MONTHS_SHORT = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
] as const;

const PT_BR_WEEKDAYS_SHORT = [
  'Dom',
  'Seg',
  'Ter',
  'Qua',
  'Qui',
  'Sex',
  'Sáb',
] as const;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * Returns local calendar date as YYYY-MM-DD without UTC conversion.
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

/**
 * Returns local year-month as YYYY-MM without UTC conversion.
 */
export function getLocalYearMonth(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  return `${year}-${month}`;
}

/**
 * Parses a YYYY-MM-DD string into a local Date at midnight (00:00:00 local).
 */
export function parseLocalDateString(dateStr: string): Date {
  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  return new Date(year, month - 1, day);
}

/**
 * Extracts YYYY-MM from a YYYY-MM-DD string.
 */
export function getYearMonthFromDate(dateStr: string): string {
  return dateStr.slice(0, 7);
}

/**
 * Returns the first and last local YYYY-MM-DD dates of a YYYY-MM month.
 */
export function getMonthDateRange(yearMonth: string): {
  startDate: string;
  endDate: string;
} {
  const [yearStr, monthStr] = yearMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const lastDay = new Date(year, month, 0).getDate();

  return {
    startDate: `${year}-${pad2(month)}-01`,
    endDate: `${year}-${pad2(month)}-${pad2(lastDay)}`,
  };
}

/**
 * Shifts a YYYY-MM string by deltaMonths using local calendar arithmetic.
 */
export function shiftYearMonth(yearMonth: string, deltaMonths: number): string {
  const [yearStr, monthStr] = yearMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const shifted = new Date(year, month - 1 + deltaMonths, 1);
  return getLocalYearMonth(shifted);
}

/**
 * Formats YYYY-MM as "Novembro 2026".
 */
export function formatYearMonthLabel(yearMonth: string): string {
  const [yearStr, monthStr] = yearMonth.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const monthName = PT_BR_MONTHS[monthIndex] ?? monthStr;
  return `${monthName} ${year}`;
}

/**
 * Formats a YYYY-MM-DD date string into a friendly local label:
 * "Hoje", "Ontem", or "Qui, 26 nov" (includes year if different from current year).
 */
export function formatFriendlyDate(
  dateStr: string,
  referenceDate: Date = new Date(),
): string {
  const todayStr = getLocalDateString(referenceDate);
  if (dateStr === todayStr) {
    return 'Hoje';
  }

  const yesterday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() - 1,
  );
  if (dateStr === getLocalDateString(yesterday)) {
    return 'Ontem';
  }

  const parsed = parseLocalDateString(dateStr);
  const weekday = PT_BR_WEEKDAYS_SHORT[parsed.getDay()];
  const day = parsed.getDate();
  const monthShort = PT_BR_MONTHS_SHORT[parsed.getMonth()];

  if (parsed.getFullYear() !== referenceDate.getFullYear()) {
    return `${weekday}, ${day} ${monthShort} ${parsed.getFullYear()}`;
  }

  return `${weekday}, ${day} ${monthShort}`;
}

/**
 * Formats total minutes as human-readable Portuguese duration:
 * e.g. 750 -> "12h 30min", 120 -> "2h", 45 -> "45min", 0 -> "0min".
 */
export function formatMinutes(totalMinutes: number): string {
  const safeMinutes =
    typeof totalMinutes === 'number' && Number.isFinite(totalMinutes)
      ? Math.max(0, Math.round(totalMinutes))
      : 0;
  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;

  if (hours > 0 && minutes > 0) {
    return `${hours}h ${minutes}min`;
  }
  if (hours > 0) {
    return `${hours}h`;
  }
  return `${minutes}min`;
}

/**
 * Formats milliseconds into HH:MM:SS for the stopwatch display.
 */
export function formatDurationMs(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

export interface MonthDayItem {
  dateStr: string;
  day: number;
  weekday: number;
}

/**
 * Returns all local calendar days for a YYYY-MM month with their weekday (0=Sun..6=Sat).
 */
export function getDaysInMonth(yearMonth: string): MonthDayItem[] {
  const [yearStr, monthStr] = yearMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const totalDays = new Date(year, month, 0).getDate();

  const days: MonthDayItem[] = [];
  for (let day = 1; day <= totalDays; day += 1) {
    const localDate = new Date(year, month - 1, day);
    days.push({
      dateStr: `${year}-${pad2(month)}-${pad2(day)}`,
      day,
      weekday: localDate.getDay(),
    });
  }
  return days;
}

/**
 * Returns the local weekday (0=Sun..6=Sat) of the 1st day of YYYY-MM.
 */
export function getFirstWeekdayOfMonth(yearMonth: string): number {
  const [yearStr, monthStr] = yearMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  return new Date(year, month - 1, 1).getDay();
}

/**
 * Adds a number of calendar days to a YYYY-MM-DD local date string.
 */
export function addDaysToLocalDate(dateStr: string, days: number): string {
  const base = parseLocalDateString(dateStr);
  const shifted = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + days,
  );
  return getLocalDateString(shifted);
}

/**
 * Returns whole calendar day difference (toDateStr - fromDateStr) in local time.
 */
export function getDaysDiffLocal(fromDateStr: string, toDateStr: string): number {
  const from = parseLocalDateString(fromDateStr);
  const to = parseLocalDateString(toDateStr);
  const fromNoon = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12);
  const toNoon = new Date(to.getFullYear(), to.getMonth(), to.getDate(), 12);
  return Math.round((toNoon.getTime() - fromNoon.getTime()) / 86400000);
}

/**
 * Adds months to a YYYY-MM-DD local date string, clamping to the last day of the target month.
 * Example: 2026-06-30 + 8 months -> 2027-02-28.
 */
export function addMonthsToLocalDate(dateStr: string, months: number): string {
  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const day = Number(dayStr);

  const targetMonthStart = new Date(year, monthIndex + months, 1);
  const targetYear = targetMonthStart.getFullYear();
  const targetMonth = targetMonthStart.getMonth();
  const lastDayOfTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);

  return `${targetYear}-${pad2(targetMonth + 1)}-${pad2(clampedDay)}`;
}

export interface ServiceYearRange {
  label: string;
  startDate: string;
  endDate: string;
  monthIndex: number;
}

/**
 * Returns the Regular Pioneer Service Year (Sep–Aug) for a local YYYY-MM string.
 * monthIndex: 0 = Sep, 1 = Oct, ..., 11 = Aug.
 */
export function getServiceYearRange(yearMonth: string): ServiceYearRange {
  const [yearStr, monthStr] = yearMonth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);

  if (month >= 9) {
    return {
      label: `${year}/${year + 1}`,
      startDate: `${year}-09-01`,
      endDate: `${year + 1}-08-31`,
      monthIndex: month - 9,
    };
  }

  return {
    label: `${year - 1}/${year}`,
    startDate: `${year - 1}-09-01`,
    endDate: `${year}-08-31`,
    monthIndex: month + 3,
  };
}


