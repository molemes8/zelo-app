import type { TimeEntryCategory } from '../types/database';

export interface CategoryMeta {
  value: TimeEntryCategory;
  label: string;
  badgeClassName: string;
  chipActiveClassName: string;
}

export const TIME_ENTRY_CATEGORIES: readonly CategoryMeta[] = [
  {
    value: 'convencional',
    label: 'Convencional',
    badgeClassName: 'bg-primary-container/70 text-on-primary-container',
    chipActiveClassName: 'bg-primary-container text-on-primary-container',
  },
  {
    value: 'cartas',
    label: 'Cartas',
    badgeClassName: 'bg-secondary-container text-on-secondary-container',
    chipActiveClassName: 'bg-secondary-container text-on-secondary-container',
  },
  {
    value: 'testemunho_publico',
    label: 'Testemunho público',
    badgeClassName: 'bg-tertiary-container text-on-tertiary-container',
    chipActiveClassName: 'bg-tertiary-container text-on-tertiary-container',
  },
  {
    value: 'ldc',
    label: 'LDC (crédito)',
    badgeClassName:
      'bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300',
    chipActiveClassName:
      'bg-amber-500/20 text-amber-900 dark:bg-amber-400/25 dark:text-amber-200',
  },
] as const;

const CATEGORY_MAP = new Map<TimeEntryCategory, CategoryMeta>(
  TIME_ENTRY_CATEGORIES.map((item) => [item.value, item]),
);

export function getCategoryMeta(
  category?: TimeEntryCategory | string | null,
): CategoryMeta {
  if (category && CATEGORY_MAP.has(category as TimeEntryCategory)) {
    return CATEGORY_MAP.get(category as TimeEntryCategory)!;
  }
  return TIME_ENTRY_CATEGORIES[0];
}

export function splitFieldAndLdcMinutes(
  entries: ReadonlyArray<{
    duration_minutes: number;
    category?: TimeEntryCategory | string | null;
  }>,
): { fieldMinutes: number; ldcMinutes: number; totalMinutes: number } {
  let fieldMinutes = 0;
  let ldcMinutes = 0;

  for (const entry of entries) {
    if (entry.category === 'ldc') {
      ldcMinutes += entry.duration_minutes;
    } else {
      fieldMinutes += entry.duration_minutes;
    }
  }

  return {
    fieldMinutes,
    ldcMinutes,
    totalMinutes: fieldMinutes + ldcMinutes,
  };
}
