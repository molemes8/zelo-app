import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, Users } from 'lucide-react';
import { useCoupleProgress } from '../../hooks/useTimeEntries';
import { formatMinutes } from '../../lib/dateUtils';
import {
  expressiveDefaultSpatial,
  expressiveFastSpatial,
} from '../../lib/motion';

const STORAGE_KEY = 'zelo-couple-progress-open';

function safeNum(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function formatGoalHours(totalMinutes: number): string {
  const hours = Math.round(safeNum(totalMinutes, 0) / 60);
  return `${hours.toLocaleString('pt-BR')}h`;
}

interface CoupleProgressCardProps {
  yearMonth: string;
}

export function CoupleProgressCard({ yearMonth }: CoupleProgressCardProps) {
  const { data: rows = [] } = useCoupleProgress(yearMonth);

  const [isOpen, setIsOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const handleToggle = () => {
    setIsOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const totals = useMemo(() => {
    let monthMinutes = 0;
    let yearMinutes = 0;
    let annualGoalMinutes = 0;

    for (const row of rows) {
      monthMinutes += safeNum(row.month_total_minutes, 0);
      yearMinutes += safeNum(row.service_year_minutes, 0);
      annualGoalMinutes += safeNum(row.annual_goal_minutes, 0);
    }

    const yearPercent =
      annualGoalMinutes > 0
        ? Math.min(100, Math.round((yearMinutes / annualGoalMinutes) * 100))
        : 0;

    return {
      monthMinutes,
      yearMinutes,
      annualGoalMinutes,
      yearPercent,
    };
  }, [rows]);

  if (rows.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Progresso do Casal"
      className="rounded-[28px] bg-surface-container border border-outline-variant/60 overflow-hidden"
    >
      {/* Collapsed / Toggle Header */}
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        className="w-full px-5 py-4 flex items-center justify-between gap-3 hover:bg-surface-container-low transition-colors cursor-pointer text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <Users size={18} />
          </div>
          <div className="min-w-0">
            <h2 className="m3-title-small text-on-surface">
              Progresso do Casal
            </h2>
            <p className="m3-body-small text-on-surface-variant tabular-nums truncate">
              {formatMinutes(totals.monthMinutes)} juntos no mês
            </p>
          </div>
        </div>

        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={expressiveFastSpatial}
          className="text-on-surface-variant shrink-0"
        >
          <ChevronDown size={19} />
        </motion.span>
      </button>

      {/* Expandable Details */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="couple-progress-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={expressiveDefaultSpatial}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 pt-1 space-y-4 border-t border-outline-variant/25">
              {/* Individual Cards */}
              <div className="space-y-3 pt-2">
                {rows.map((member) => {
                  const memberMonthMinutes = safeNum(member.month_total_minutes, 0);
                  const memberLdcMinutes = safeNum(member.month_ldc_minutes, 0);
                  const memberYearMinutes = safeNum(member.service_year_minutes, 0);
                  const memberAnnualGoal = safeNum(member.annual_goal_minutes, 0);

                  const monthlyTarget = Math.max(
                    1,
                    Math.round(memberAnnualGoal / 12),
                  );
                  const monthPct = Math.min(
                    100,
                    Math.round((memberMonthMinutes / monthlyTarget) * 100),
                  );
                  const yearPct =
                    memberAnnualGoal > 0
                      ? Math.min(
                          100,
                          Math.round(
                            (memberYearMinutes / memberAnnualGoal) * 100,
                          ),
                        )
                      : 0;

                  return (
                    <div
                      key={member.user_id}
                      className="rounded-2xl bg-surface-container p-3.5 space-y-2.5"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="m3-title-small text-on-surface truncate">
                          {member.display_name || 'Publicador'}
                        </span>
                        <span className="m3-label-medium tabular-nums text-primary-text shrink-0">
                          {formatMinutes(memberMonthMinutes)} no mês
                          {memberLdcMinutes > 0 && (
                            <span className="text-on-surface-variant font-normal">
                              {' '}
                              ({formatMinutes(memberLdcMinutes)} LDC)
                            </span>
                          )}
                        </span>
                      </div>

                      {/* Month bar */}
                      <div className="h-1.5 w-full rounded-full bg-surface-container-highest overflow-hidden">
                        <div
                          style={{ width: `${monthPct}%` }}
                          className="h-full rounded-full bg-primary transition-all duration-300"
                        />
                      </div>

                      {/* Service Year bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 m3-body-small text-on-surface-variant tabular-nums">
                          <span>
                            Ano: {formatMinutes(memberYearMinutes)} /{' '}
                            {formatGoalHours(memberAnnualGoal)}
                          </span>
                          <span>{yearPct}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-surface-container-highest overflow-hidden">
                          <div
                            style={{ width: `${yearPct}%` }}
                            className="h-full rounded-full bg-tertiary transition-all duration-300"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Consolidated Couple Service Year Bar */}
              {totals.annualGoalMinutes > 0 && (
                <div className="rounded-2xl bg-primary-container/45 border border-primary/20 p-3.5 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 tabular-nums">
                    <span className="m3-label-large text-on-primary-container">
                      Casal no Ano de Serviço
                    </span>
                    <span className="m3-label-medium text-on-primary-container">
                      {totals.yearPercent}%
                    </span>
                  </div>
                  <p className="m3-title-small tabular-nums text-on-primary-container">
                    {formatMinutes(totals.yearMinutes)}{' '}
                    <span className="m3-body-small font-normal opacity-80">
                      / {formatGoalHours(totals.annualGoalMinutes)}
                    </span>
                  </p>
                  <div className="h-2 w-full rounded-full bg-surface-container-lowest/70 overflow-hidden">
                    <div
                      style={{ width: `${totals.yearPercent}%` }}
                      className="h-full rounded-full bg-primary transition-all duration-300"
                    />
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
