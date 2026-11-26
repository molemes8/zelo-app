import {
  formatMinutes,
  getLocalDateString,
  getLocalYearMonth,
  getMonthDateRange,
  getServiceYearRange,
  type ServiceYearRange,
} from './dateUtils';

export type PaceFeedbackLevel =
  | 'goal_reached'
  | 'ahead'
  | 'on_track'
  | 'attention'
  | 'behind'
  | 'very_behind';

export type PaceFeedbackTone =
  | 'success'
  | 'primary'
  | 'secondary'
  | 'amber'
  | 'orange'
  | 'error';

export interface PaceFeedback {
  level: PaceFeedbackLevel;
  label: string;
  message: string;
  tone: PaceFeedbackTone;
  badgeClassName: string;
}

const TONE_BADGE_CLASSES: Record<PaceFeedbackTone, string> = {
  success:
    'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300',
  primary: 'bg-primary-container text-on-primary-container',
  secondary: 'bg-secondary-container text-on-secondary-container',
  amber:
    'bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300',
  orange:
    'bg-orange-500/15 text-orange-800 dark:bg-orange-400/20 dark:text-orange-300',
  error: 'bg-error-container text-on-error-container',
};

export function formatSignedMinutes(minutes: number): string {
  const rounded = Math.round(minutes);
  if (rounded === 0) return '0min';
  const sign = rounded > 0 ? '+' : '-';
  return `${sign}${formatMinutes(Math.abs(rounded))}`;
}

export function getPaceFeedback(
  balanceMinutes: number,
  totalDone: number,
  goalMinutes: number,
  scope: 'month' | 'year',
): PaceFeedback {
  if (goalMinutes > 0 && totalDone >= goalMinutes) {
    const goalHours = Math.round(goalMinutes / 60);
    return {
      level: 'goal_reached',
      label: scope === 'year' ? `${goalHours}h batidas!` : 'Meta batida!',
      message:
        scope === 'year'
          ? 'Alvo anual concluído com alegria!'
          : 'Parabéns! Meta mensal concluída.',
      tone: 'success',
      badgeClassName: TONE_BADGE_CLASSES.success,
    };
  }

  const aheadThreshold = scope === 'month' ? 120 : 300;
  const attentionThreshold = scope === 'month' ? -300 : -900;
  const behindThreshold = scope === 'month' ? -600 : -1800;

  if (balanceMinutes >= aheadThreshold) {
    return {
      level: 'ahead',
      label: 'Adiantado',
      message: `${formatSignedMinutes(balanceMinutes)} de folga no ritmo.`,
      tone: 'primary',
      badgeClassName: TONE_BADGE_CLASSES.primary,
    };
  }

  if (balanceMinutes > -aheadThreshold) {
    return {
      level: 'on_track',
      label: 'No ritmo',
      message: 'Seguindo firme dentro da meta.',
      tone: 'secondary',
      badgeClassName: TONE_BADGE_CLASSES.secondary,
    };
  }

  if (balanceMinutes >= attentionThreshold) {
    return {
      level: 'attention',
      label: 'Atenção',
      message: 'Um pouco atrás — pequeno ajuste já recupera.',
      tone: 'amber',
      badgeClassName: TONE_BADGE_CLASSES.amber,
    };
  }

  if (balanceMinutes >= behindThreshold) {
    return {
      level: 'behind',
      label: 'Atrasado',
      message: 'Vale reforçar a programação esta semana.',
      tone: 'orange',
      badgeClassName: TONE_BADGE_CLASSES.orange,
    };
  }

  return {
    level: 'very_behind',
    label: 'Muito atrasado',
    message: 'Replaneje os próximos dias para tirar a diferença.',
    tone: 'error',
    badgeClassName: TONE_BADGE_CLASSES.error,
  };
}

export function computeMonthlyExpectedMinutes(
  yearMonth: string,
  goalMinutes: number,
  plannedDates: string[] = [],
  referenceDate: Date = new Date(),
): number {
  if (goalMinutes <= 0) return 0;

  const currentYearMonth = getLocalYearMonth(referenceDate);
  if (yearMonth < currentYearMonth) return goalMinutes;
  if (yearMonth > currentYearMonth) return 0;

  const todayStr = getLocalDateString(referenceDate);
  if (plannedDates.length > 0) {
    const plannedUpToToday = plannedDates.filter((d) => d <= todayStr).length;
    return Math.round((plannedUpToToday / plannedDates.length) * goalMinutes);
  }

  const dayOfMonth = referenceDate.getDate();
  const daysInMonth = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth() + 1,
    0,
  ).getDate();

  return Math.round((dayOfMonth / daysInMonth) * goalMinutes);
}

export interface ServiceYearEntrySlice {
  entry_date: string;
  duration_minutes: number;
}

export interface ServiceYearSummary {
  range: ServiceYearRange;
  annualGoalMinutes: number;
  monthlyAverage: number;
  closedMonthsMinutes: number;
  closedMonthsCarryover: number;
  totalServiceYearMinutes: number;
  expectedUpToTodayMinutes: number;
  annualBalanceMinutes: number;
  remainingForAnnualGoal: number;
  remainingMonthsAfterCurrent: number;
  suggestedMonthlyAvgRemaining: number;
  progressPercent: number;
  feedback: PaceFeedback;
}

export function computeServiceYearSummary(
  entries: ServiceYearEntrySlice[],
  yearMonth: string,
  annualGoalMinutes = 36000,
  referenceDate: Date = new Date(),
): ServiceYearSummary {
  const safeAnnualGoal = annualGoalMinutes > 0 ? annualGoalMinutes : 36000;
  const monthlyAverage = Math.round(safeAnnualGoal / 12);
  const range = getServiceYearRange(yearMonth);

  const { startDate: monthStartDate, endDate: monthEndDate } =
    getMonthDateRange(yearMonth);

  let closedMonthsMinutes = 0;
  let totalServiceYearMinutes = 0;

  for (const entry of entries) {
    if (entry.entry_date < range.startDate || entry.entry_date > range.endDate) {
      continue;
    }
    if (entry.entry_date < monthStartDate) {
      closedMonthsMinutes += entry.duration_minutes;
    }
    if (entry.entry_date <= monthEndDate) {
      totalServiceYearMinutes += entry.duration_minutes;
    }
  }

  const closedMonthsCarryover =
    closedMonthsMinutes - range.monthIndex * monthlyAverage;

  const currentYearMonth = getLocalYearMonth(referenceDate);
  let expectedUpToTodayMinutes: number;

  if (yearMonth === currentYearMonth) {
    const dayOfMonth = referenceDate.getDate();
    const daysInMonth = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth() + 1,
      0,
    ).getDate();
    expectedUpToTodayMinutes =
      range.monthIndex * monthlyAverage +
      Math.round((dayOfMonth / daysInMonth) * monthlyAverage);
  } else if (yearMonth < currentYearMonth) {
    expectedUpToTodayMinutes = (range.monthIndex + 1) * monthlyAverage;
  } else {
    expectedUpToTodayMinutes = range.monthIndex * monthlyAverage;
  }

  const annualBalanceMinutes =
    totalServiceYearMinutes - expectedUpToTodayMinutes;
  const remainingForAnnualGoal = Math.max(
    0,
    safeAnnualGoal - totalServiceYearMinutes,
  );
  const remainingMonthsAfterCurrent = Math.max(0, 11 - range.monthIndex);
  const suggestedMonthlyAvgRemaining =
    remainingMonthsAfterCurrent > 0
      ? Math.ceil(remainingForAnnualGoal / remainingMonthsAfterCurrent)
      : remainingForAnnualGoal;

  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round((totalServiceYearMinutes / safeAnnualGoal) * 100)),
  );

  const feedback = getPaceFeedback(
    annualBalanceMinutes,
    totalServiceYearMinutes,
    safeAnnualGoal,
    'year',
  );

  return {
    range,
    annualGoalMinutes: safeAnnualGoal,
    monthlyAverage,
    closedMonthsMinutes,
    closedMonthsCarryover,
    totalServiceYearMinutes,
    expectedUpToTodayMinutes,
    annualBalanceMinutes,
    remainingForAnnualGoal,
    remainingMonthsAfterCurrent,
    suggestedMonthlyAvgRemaining,
    progressPercent,
    feedback,
  };
}
