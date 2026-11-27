import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, X } from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useSheetPanelMotion } from '../../hooks/useMediaQuery';
import type { ServiceYearEntry } from '../../hooks/useTimeEntries';
import {
  formatMinutes,
  formatYearMonthLabel,
  getLocalYearMonth,
} from '../../lib/dateUtils';
import {
  backdropExitTransition,
  expressiveDefaultSpatial,
  expressiveFastSpatial,
  sheetExitTransition,
  standardFastEffects,
} from '../../lib/motion';
import {
  formatSignedMinutes,
  type ServiceYearSummary,
} from '../../lib/paceFeedback';

interface ServiceYearChartSheetProps {
  open: boolean;
  selectedYearMonth: string;
  entries: ServiceYearEntry[];
  summary: ServiceYearSummary;
  onClose: () => void;
}

const SERVICE_MONTH_SHORT = [
  'Set',
  'Out',
  'Nov',
  'Dez',
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
] as const;

interface MonthBarBucket {
  index: number;
  shortLabel: string;
  yearMonth: string;
  fieldMinutes: number;
  ldcMinutes: number;
  totalMinutes: number;
  isFuture: boolean;
  isCurrentLocal: boolean;
}

export function ServiceYearChartSheet({
  open,
  selectedYearMonth,
  entries,
  summary,
  onClose,
}: ServiceYearChartSheetProps) {
  const currentLocalYearMonth = getLocalYearMonth();
  const [activeIndex, setActiveIndex] = useState(summary.range.monthIndex);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(summary.range.monthIndex);
  }, [open, summary.range.monthIndex, selectedYearMonth]);

  useBodyScrollLock(open);

  const panelMotion = useSheetPanelMotion();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const monthlyGoal = summary.monthlyAverage;
  const monthlyGoalHours = Math.round(monthlyGoal / 60);

  const buckets = useMemo<MonthBarBucket[]>(() => {
    const startYear = Number(summary.range.startDate.slice(0, 4));
    const byYm = new Map<string, { field: number; ldc: number }>();

    for (const entry of entries) {
      const ym = entry.entry_date.slice(0, 7);
      const curr = byYm.get(ym) ?? { field: 0, ldc: 0 };
      if (entry.category === 'ldc') {
        curr.ldc += entry.duration_minutes;
      } else {
        curr.field += entry.duration_minutes;
      }
      byYm.set(ym, curr);
    }

    return SERVICE_MONTH_SHORT.map((shortLabel, idx) => {
      const calendarMonth = ((8 + idx) % 12) + 1;
      const calendarYear = idx < 4 ? startYear : startYear + 1;
      const ym = `${calendarYear}-${String(calendarMonth).padStart(2, '0')}`;
      const agg = byYm.get(ym) ?? { field: 0, ldc: 0 };

      return {
        index: idx,
        shortLabel,
        yearMonth: ym,
        fieldMinutes: agg.field,
        ldcMinutes: agg.ldc,
        totalMinutes: agg.field + agg.ldc,
        isFuture: ym > currentLocalYearMonth,
        isCurrentLocal: ym === currentLocalYearMonth,
      };
    });
  }, [entries, summary.range.startDate, currentLocalYearMonth]);

  const maxMinutes = useMemo(() => {
    const highestBar = buckets.reduce(
      (max, b) => Math.max(max, b.totalMinutes),
      0,
    );
    return Math.max(monthlyGoal * 1.25, highestBar * 1.12, 3600);
  }, [buckets, monthlyGoal]);

  const activeBucket = buckets[activeIndex] ?? buckets[summary.range.monthIndex];
  const activeDeltaVsGoal = activeBucket.totalMinutes - monthlyGoal;

  // SVG Geometry
  const svgWidth = 360;
  const svgHeight = 190;
  const padTop = 18;
  const padBottom = 28;
  const padLeft = 28;
  const padRight = 8;
  const plotHeight = svgHeight - padTop - padBottom;
  const plotWidth = svgWidth - padLeft - padRight;
  const slotWidth = plotWidth / 12;
  const barWidth = Math.min(18, slotWidth * 0.62);

  const goalY = padTop + plotHeight * (1 - monthlyGoal / maxMinutes);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="service-year-chart-sheet"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', transition: sheetExitTransition }}
          className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="service-year-chart-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, pointerEvents: 'none', transition: backdropExitTransition }}
            transition={standardFastEffects}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          <motion.div
            {...panelMotion}
            transition={expressiveDefaultSpatial}
            className="sheet-panel relative z-10 w-full max-w-lg md:max-w-xl max-h-[92dvh] md:max-h-[85dvh] flex flex-col rounded-t-[28px] md:rounded-[28px] bg-surface-container-low text-on-surface shadow-2xl border-t md:border border-outline-variant/30 pb-safe"
          >
            {/* Fixed Header */}
            <div className="shrink-0 px-5 pt-3 pb-4 border-b border-outline-variant/25">
              <div className="flex justify-center pb-2.5">
                <div className="h-1 w-10 rounded-full bg-outline-variant md:invisible" />
              </div>

              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <BarChart3 size={18} className="text-tertiary shrink-0" />
                    <h2
                      id="service-year-chart-title"
                      className="m3-title-large text-on-surface truncate"
                    >
                      Ano de Serviço {summary.range.label}
                    </h2>
                  </div>
                  <p className="m3-body-small text-on-surface-variant mt-0.5">
                    Toque em qualquer mês para ver os detalhes
                  </p>
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  transition={expressiveFastSpatial}
                  onClick={onClose}
                  aria-label="Fechar"
                  className="h-9 w-9 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center hover:bg-surface-container-highest transition-colors cursor-pointer shrink-0"
                >
                  <X size={18} />
                </motion.button>
              </div>
            </div>

            {/* Single Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
              {/* Pure SVG 12-Month Bar Chart */}
              <div className="rounded-2xl bg-surface-container p-3 border border-outline-variant/30">
                <svg
                  viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                  className="w-full h-auto overflow-visible select-none"
                  role="img"
                  aria-label={`Gráfico mensal do Ano de Serviço ${summary.range.label}`}
                >
                  {/* Baseline */}
                  <line
                    x1={padLeft}
                    y1={padTop + plotHeight}
                    x2={svgWidth - padRight}
                    y2={padTop + plotHeight}
                    stroke="var(--md-sys-color-outline-variant)"
                    strokeWidth={1}
                    strokeOpacity={0.5}
                  />

                  {/* Dashed 50h Reference Line */}
                  <line
                    x1={padLeft}
                    y1={goalY}
                    x2={svgWidth - padRight}
                    y2={goalY}
                    stroke="var(--accent)"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                    strokeOpacity={0.95}
                  />
                  <text
                    x={padLeft - 4}
                    y={goalY + 3.5}
                    textAnchor="end"
                    fill="var(--md-sys-color-on-surface-variant)"
                    fontSize={10}
                    fontWeight={600}
                  >
                    {monthlyGoalHours}h
                  </text>

                  {/* 12 Monthly Bars */}
                  {buckets.map((bucket) => {
                    const centerX = padLeft + (bucket.index + 0.5) * slotWidth;
                    const barX = centerX - barWidth / 2;
                    const rawHeight =
                      (bucket.totalMinutes / maxMinutes) * plotHeight;
                    const barHeight =
                      bucket.totalMinutes > 0 ? Math.max(4, rawHeight) : 4;
                    const barY = padTop + plotHeight - barHeight;

                    const isSelected = bucket.index === activeIndex;
                    const metGoal = bucket.totalMinutes >= monthlyGoal;

                    let fillColor = 'var(--md-sys-color-surface-container-highest)';
                    if (bucket.totalMinutes > 0) {
                      fillColor = metGoal
                        ? 'var(--color-success)'
                        : 'var(--md-sys-color-primary-text)';
                    }

                    return (
                      <g
                        key={bucket.yearMonth}
                        onClick={() => setActiveIndex(bucket.index)}
                        className="cursor-pointer"
                        role="button"
                        tabIndex={0}
                        aria-label={`${formatYearMonthLabel(bucket.yearMonth)}: ${formatMinutes(bucket.totalMinutes)}`}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setActiveIndex(bucket.index);
                          }
                        }}
                      >
                        {/* Invisible larger tap hit area */}
                        <rect
                          x={padLeft + bucket.index * slotWidth}
                          y={padTop - 6}
                          width={slotWidth}
                          height={plotHeight + padBottom + 6}
                          fill="transparent"
                        />

                        {/* Selected subtle column highlight */}
                        {isSelected && (
                          <rect
                            x={padLeft + bucket.index * slotWidth + 2}
                            y={padTop - 4}
                            width={slotWidth - 4}
                            height={plotHeight + 6}
                            rx={8}
                            fill="var(--md-sys-color-primary-container)"
                            fillOpacity={0.45}
                          />
                        )}

                        {/* Bar */}
                        <rect
                          x={barX}
                          y={barY}
                          width={barWidth}
                          height={barHeight}
                          rx={6}
                          fill={fillColor}
                          fillOpacity={
                            bucket.isFuture && bucket.totalMinutes === 0
                              ? 0.45
                              : isSelected
                                ? 1
                                : 0.78
                          }
                          stroke={
                            bucket.isCurrentLocal
                              ? 'var(--md-sys-color-tertiary)'
                              : 'none'
                          }
                          strokeWidth={bucket.isCurrentLocal ? 1.5 : 0}
                        />

                        {/* Month label */}
                        <text
                          x={centerX}
                          y={svgHeight - 8}
                          textAnchor="middle"
                          fill={
                            isSelected
                              ? 'var(--md-sys-color-primary)'
                              : bucket.isCurrentLocal
                                ? 'var(--md-sys-color-on-surface)'
                                : 'var(--md-sys-color-on-surface-variant)'
                          }
                          fontSize={10}
                          fontWeight={
                            isSelected || bucket.isCurrentLocal ? 700 : 500
                          }
                        >
                          {bucket.shortLabel}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Selected Month Detail Card */}
              <div className="rounded-2xl bg-surface-container p-4 border border-outline-variant/30 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="m3-title-small text-on-surface">
                      {formatYearMonthLabel(activeBucket.yearMonth)}
                    </span>
                    {activeBucket.isCurrentLocal && (
                      <span className="px-2 py-0.5 rounded-full bg-tertiary-container text-on-tertiary-container m3-label-small">
                        Atual
                      </span>
                    )}
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full m3-label-small tabular-nums ${
                      activeDeltaVsGoal >= 0
                        ? 'bg-success-container text-on-success-container'
                        : activeBucket.isFuture
                          ? 'bg-surface-container-highest text-on-surface-variant'
                          : 'bg-secondary-container text-on-secondary-container'
                    }`}
                  >
                    {activeBucket.isFuture && activeBucket.totalMinutes === 0
                      ? 'Mês futuro'
                      : `${formatSignedMinutes(activeDeltaVsGoal)} vs ${monthlyGoalHours}h`}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2 tabular-nums">
                  <span className="m3-headline-small text-primary-text">
                    {formatMinutes(activeBucket.totalMinutes)}
                  </span>

                  {activeBucket.ldcMinutes > 0 && (
                    <span className="m3-body-small text-on-surface-variant">
                      Campo: {formatMinutes(activeBucket.fieldMinutes)} · LDC:{' '}
                      {formatMinutes(activeBucket.ldcMinutes)}
                    </span>
                  )}
                </div>
              </div>

              {/* Consolidated Service Year Footer */}
              <div className="grid grid-cols-3 gap-2 pb-2">
                <div className="rounded-2xl bg-surface-container-high/70 p-3 space-y-0.5">
                  <span className="m3-label-small text-on-surface-variant block">
                    Acumulado
                  </span>
                  <span className="m3-title-small tabular-nums text-on-surface block">
                    {formatMinutes(summary.totalServiceYearMinutes)}
                  </span>
                </div>

                <div className="rounded-2xl bg-surface-container-high/70 p-3 space-y-0.5">
                  <span className="m3-label-small text-on-surface-variant block">
                    Saldo ritmo
                  </span>
                  <span className="m3-title-small tabular-nums text-on-surface block">
                    {formatSignedMinutes(summary.annualBalanceMinutes)}
                  </span>
                </div>

                <div className="rounded-2xl bg-surface-container-high/70 p-3 space-y-0.5">
                  <span className="m3-label-small text-on-surface-variant block">
                    Média restante
                  </span>
                  <span className="m3-title-small tabular-nums text-on-surface block">
                    {summary.remainingForAnnualGoal > 0
                      ? `${formatMinutes(summary.suggestedMonthlyAvgRemaining)}`
                      : '0min'}
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
