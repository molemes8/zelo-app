import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  RotateCcw,
  Target,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  useClearMonthlySchedule,
  useMonthlySchedule,
  useMonthlyTimeEntries,
  useSaveMonthlySchedule,
  useServiceYearEntries,
} from '../hooks/useTimeEntries';
import {
  formatMinutes,
  formatYearMonthLabel,
  getDaysInMonth,
  getLocalDateString,
  getLocalYearMonth,
  parseLocalDateString,
  shiftYearMonth,
} from '../lib/dateUtils';
import {
  computeServiceYearSummary,
  formatSignedMinutes,
} from '../lib/paceFeedback';
import {
  expressiveDefaultSpatial,
  expressiveFastSpatial,
  standardFastEffects,
} from '../lib/motion';

const GOAL_PRESETS_HOURS = [15, 30, 50] as const;

const WEEKDAY_BUTTONS = [
  { index: 1, short: 'Seg', label: 'Segunda-feira' },
  { index: 2, short: 'Ter', label: 'Terça-feira' },
  { index: 3, short: 'Qua', label: 'Quarta-feira' },
  { index: 4, short: 'Qui', label: 'Quinta-feira' },
  { index: 5, short: 'Sex', label: 'Sexta-feira' },
  { index: 6, short: 'Sáb', label: 'Sábado' },
  { index: 0, short: 'Dom', label: 'Domingo' },
] as const;

const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

interface SnackbarState {
  message: string;
  tone: 'default' | 'error';
}

function areStringArraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function SchedulePage() {
  const { profile } = useAuth();
  const isPioneer = Boolean(profile?.is_pioneer);
  const currentYearMonth = getLocalYearMonth();
  const todayStr = getLocalDateString();

  const [selectedMonth, setSelectedMonth] = useState(currentYearMonth);
  const previousMonth = shiftYearMonth(selectedMonth, -1);

  const { data: schedule, isLoading: isScheduleLoading } =
    useMonthlySchedule(selectedMonth);
  const { data: prevSchedule } = useMonthlySchedule(previousMonth);
  const { data: entries = [] } = useMonthlyTimeEntries(selectedMonth);
  const { data: serviceYearEntries = [] } = useServiceYearEntries(selectedMonth);

  const saveSchedule = useSaveMonthlySchedule();
  const clearSchedule = useClearMonthlySchedule();

  const [goalHoursStr, setGoalHoursStr] = useState('');
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([]);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [snackbar, setSnackbar] = useState<SnackbarState | null>(null);
  const snackbarTimerRef = useRef<number | undefined>(undefined);

  const showSnackbar = (
    message: string,
    tone: SnackbarState['tone'] = 'default',
  ) => {
    window.clearTimeout(snackbarTimerRef.current);
    setSnackbar({ message, tone });
    snackbarTimerRef.current = window.setTimeout(() => {
      setSnackbar(null);
    }, 3500);
  };

  useEffect(() => {
    return () => {
      window.clearTimeout(snackbarTimerRef.current);
    };
  }, []);

  // Derive active weekdays from saved planned_dates whenever month/schedule changes
  useEffect(() => {
    setConfirmingClear(false);
    if (schedule) {
      const hours = Math.round(schedule.goal_minutes / 60);
      setGoalHoursStr(hours > 0 ? String(hours) : '');
      const derivedWeekdays = Array.from(
        new Set(
          (schedule.planned_dates ?? []).map((dateStr) =>
            parseLocalDateString(dateStr).getDay(),
          ),
        ),
      ).sort((a, b) => a - b);
      setSelectedWeekdays(derivedWeekdays);
    } else {
      setGoalHoursStr('');
      setSelectedWeekdays([]);
    }
  }, [selectedMonth, schedule]);

  const monthDays = useMemo(() => getDaysInMonth(selectedMonth), [selectedMonth]);

  const selectedWeekdaysSet = useMemo(
    () => new Set(selectedWeekdays),
    [selectedWeekdays],
  );

  const generatedPlannedDates = useMemo(
    () =>
      monthDays
        .filter((day) => selectedWeekdaysSet.has(day.weekday))
        .map((day) => day.dateStr),
    [monthDays, selectedWeekdaysSet],
  );

  const totalMonthMinutes = useMemo(
    () => entries.reduce((sum, entry) => sum + entry.duration_minutes, 0),
    [entries],
  );

  const pioneerCarryover = useMemo(() => {
    if (!isPioneer) return null;
    const summary = computeServiceYearSummary(
      serviceYearEntries,
      selectedMonth,
      profile?.annual_goal_minutes ?? 36000,
    );
    if (summary.closedMonthsCarryover >= 0) return null;

    const compensatedHours = Math.ceil(
      (summary.monthlyAverage + Math.abs(summary.closedMonthsCarryover)) / 60,
    );

    return {
      carryoverMinutes: summary.closedMonthsCarryover,
      compensatedHours,
    };
  }, [
    isPioneer,
    serviceYearEntries,
    selectedMonth,
    profile?.annual_goal_minutes,
  ]);

  const parsedGoalHours = Math.max(
    0,
    Number.parseInt(goalHoursStr || '0', 10) || 0,
  );
  const draftGoalMinutes = parsedGoalHours * 60;

  const savedGoalMinutes = schedule?.goal_minutes ?? 0;
  const savedDatesSorted = useMemo(
    () => [...(schedule?.planned_dates ?? [])].sort(),
    [schedule],
  );

  const hasUnsavedChanges = useMemo(() => {
    if (!schedule) {
      return draftGoalMinutes > 0 || selectedWeekdays.length > 0;
    }
    return (
      draftGoalMinutes !== savedGoalMinutes ||
      !areStringArraysEqual(generatedPlannedDates, savedDatesSorted)
    );
  }, [
    schedule,
    draftGoalMinutes,
    savedGoalMinutes,
    selectedWeekdays.length,
    generatedPlannedDates,
    savedDatesSorted,
  ]);

  const canRepeatPreviousMonth = Boolean(
    !isScheduleLoading &&
      !schedule &&
      selectedWeekdays.length === 0 &&
      draftGoalMinutes === 0 &&
      prevSchedule &&
      (prevSchedule.goal_minutes > 0 ||
        (prevSchedule.planned_dates?.length ?? 0) > 0),
  );

  const previewStats = useMemo(() => {
    const plannedCount = generatedPlannedDates.length;
    const plannedAvgMinutes =
      draftGoalMinutes > 0 && plannedCount > 0
        ? Math.ceil(draftGoalMinutes / plannedCount)
        : 0;

    const isCurrentMonth = selectedMonth === currentYearMonth;
    const upcomingDates = generatedPlannedDates.filter((d) => d >= todayStr);
    const remainingPlannedDays = upcomingDates.length;
    const remainingMinutes = Math.max(0, draftGoalMinutes - totalMonthMinutes);
    const isGoalReached = draftGoalMinutes > 0 && remainingMinutes === 0;

    const currentPaceMinutes =
      isCurrentMonth && remainingMinutes > 0 && remainingPlannedDays > 0
        ? Math.ceil(remainingMinutes / remainingPlannedDays)
        : 0;

    return {
      plannedCount,
      plannedAvgMinutes,
      isCurrentMonth,
      remainingPlannedDays,
      remainingMinutes,
      isGoalReached,
      currentPaceMinutes,
    };
  }, [
    generatedPlannedDates,
    draftGoalMinutes,
    selectedMonth,
    currentYearMonth,
    todayStr,
    totalMonthMinutes,
  ]);

  const handleGoalHoursInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 3);
    setGoalHoursStr(digits);
  };

  const handleSelectPresetHours = (hours: number) => {
    setGoalHoursStr((prev) => (Number(prev) === hours ? '' : String(hours)));
  };

  const handleToggleWeekday = (weekdayIndex: number) => {
    setSelectedWeekdays((prev) =>
      prev.includes(weekdayIndex)
        ? prev.filter((d) => d !== weekdayIndex)
        : [...prev, weekdayIndex].sort((a, b) => a - b),
    );
  };

  const allWeekdaysSelected = selectedWeekdays.length === 7;

  const handleToggleAllWeekdays = () => {
    setSelectedWeekdays(allWeekdaysSelected ? [] : [...ALL_WEEKDAYS]);
  };

  const handleRepeatPreviousMonth = () => {
    if (!prevSchedule) return;

    const prevWeekdays = Array.from(
      new Set(
        (prevSchedule.planned_dates ?? []).map((dateStr) =>
          parseLocalDateString(dateStr).getDay(),
        ),
      ),
    ).sort((a, b) => a - b);

    const prevHours = Math.round(prevSchedule.goal_minutes / 60);
    setGoalHoursStr(prevHours > 0 ? String(prevHours) : '');
    setSelectedWeekdays(prevWeekdays);
    showSnackbar('Padrão do mês anterior aplicado. Toque em salvar!');
  };

  const handleSave = () => {
    saveSchedule.mutate(
      {
        year_month: selectedMonth,
        goal_minutes: draftGoalMinutes,
        planned_dates: generatedPlannedDates,
      },
      {
        onSuccess: () => {
          showSnackbar('Programação salva!');
        },
        onError: () => {
          showSnackbar(
            'Não foi possível salvar a programação. Tente novamente.',
            'error',
          );
        },
      },
    );
  };

  const handleClearMonth = () => {
    setConfirmingClear(false);

    if (!schedule) {
      setGoalHoursStr('');
      setSelectedWeekdays([]);
      return;
    }

    clearSchedule.mutate(selectedMonth, {
      onSuccess: () => {
        setGoalHoursStr('');
        setSelectedWeekdays([]);
        showSnackbar('Programação do mês removida.');
      },
      onError: () => {
        showSnackbar('Não foi possível limpar a programação.', 'error');
      },
    });
  };

  const hasAnyScheduleOrDraft = Boolean(
    schedule || draftGoalMinutes > 0 || selectedWeekdays.length > 0,
  );

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={expressiveDefaultSpatial}
        className="space-y-4"
      >
        {/* 1. Seletor de Mês */}
        <section
          aria-label="Seleção do mês"
          className="rounded-[28px] bg-surface-container border border-outline-variant/60 px-4 py-3.5 flex items-center justify-between gap-2"
        >
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={expressiveFastSpatial}
            onClick={() => setSelectedMonth((prev) => shiftYearMonth(prev, -1))}
            aria-label="Mês anterior"
            className="h-9 w-9 rounded-full text-on-surface-variant flex items-center justify-center hover:bg-surface-container-high transition-colors cursor-pointer"
          >
            <ChevronLeft size={20} />
          </motion.button>

          <button
            type="button"
            onClick={() => setSelectedMonth(currentYearMonth)}
            title={
              selectedMonth !== currentYearMonth
                ? 'Voltar para o mês atual'
                : undefined
            }
            className="flex flex-col items-center cursor-pointer"
          >
            <span className="m3-title-medium text-on-surface">
              {formatYearMonthLabel(selectedMonth)}
            </span>
            {selectedMonth !== currentYearMonth && (
              <span className="m3-label-small text-primary-text">
                Voltar para o mês atual
              </span>
            )}
          </button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            transition={expressiveFastSpatial}
            onClick={() => setSelectedMonth((prev) => shiftYearMonth(prev, 1))}
            aria-label="Próximo mês"
            className="h-9 w-9 rounded-full text-on-surface-variant flex items-center justify-center hover:bg-surface-container-high transition-colors cursor-pointer"
          >
            <ChevronRight size={20} />
          </motion.button>
        </section>

        {/* Grade adaptativa: 1 coluna no mobile, 2 colunas no tablet deitado (lg) */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6 items-start">
        {/* Coluna esquerda — Meta + Dias da semana */}
        <div className="lg:col-span-7 space-y-4">
        {/* 2. Card de Meta Mensal */}
        <section
          aria-label="Meta mensal"
          className="rounded-[28px] bg-surface-container border border-outline-variant/60 p-5 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <Target size={18} />
            </div>
            <div>
              <h1 className="m3-title-medium text-on-surface">Meta mensal</h1>
              <p className="m3-body-small text-on-surface-variant">
                Escolha um alvo ou digite as horas
              </p>
            </div>
          </div>

          {/* Pioneer negative carryover hint */}
          {pioneerCarryover && (
            <div className="rounded-2xl bg-secondary-container border border-secondary/30 px-3.5 py-3 flex items-center justify-between gap-3">
              <p className="m3-body-small text-on-surface tabular-nums">
                Saldo herdado no ano de serviço:{' '}
                <strong className="font-semibold">
                  {formatSignedMinutes(pioneerCarryover.carryoverMinutes)}
                </strong>
                . Para compensar neste mês, a meta ajustada seria{' '}
                <strong className="font-semibold">
                  {pioneerCarryover.compensatedHours}h
                </strong>
                .
              </p>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                transition={expressiveFastSpatial}
                onClick={() =>
                  setGoalHoursStr(String(pioneerCarryover.compensatedHours))
                }
                className="h-8 px-3 rounded-full bg-surface-container-lowest text-on-surface m3-label-small shrink-0 border border-outline-variant/40 hover:bg-surface-container-low transition-colors cursor-pointer"
              >
                Aplicar {pioneerCarryover.compensatedHours}h
              </motion.button>
            </div>
          )}

          {/* M3 Filter Chips + Custom Hours Input */}
          <div className="flex items-center gap-2 flex-wrap">
            {GOAL_PRESETS_HOURS.map((hours) => {
              const isSelected = parsedGoalHours === hours;
              return (
                <motion.button
                  key={hours}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={expressiveFastSpatial}
                  onClick={() => handleSelectPresetHours(hours)}
                  className={`h-10 px-4 rounded-full m3-label-large inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest'
                  }`}
                >
                  {isSelected && <Check size={15} strokeWidth={2.5} />}
                  <span className="tabular-nums">{hours}h</span>
                </motion.button>
              );
            })}

            <label className="flex-1 min-w-[104px] h-10 rounded-full bg-surface-container-low px-3.5 border border-outline-variant/60 focus-within:border-primary flex items-center justify-between gap-1.5 transition-colors">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={goalHoursStr}
                onChange={(e) => handleGoalHoursInput(e.target.value)}
                placeholder="Outra"
                aria-label="Meta personalizada em horas"
                className="w-full bg-transparent m3-label-large tabular-nums text-on-surface placeholder:text-on-surface-variant/65 focus:outline-none"
              />
              <span className="m3-label-medium text-on-surface-variant shrink-0">
                horas
              </span>
            </label>
          </div>

          {/* Repeat previous month pattern CTA */}
          <AnimatePresence>
            {canRepeatPreviousMonth && (
              <motion.button
                type="button"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={standardFastEffects}
                whileTap={{ scale: 0.98 }}
                onClick={handleRepeatPreviousMonth}
                className="w-full rounded-2xl bg-tertiary-container/60 text-on-tertiary-container px-4 py-3 flex items-center justify-center gap-2 m3-label-large hover:bg-tertiary-container/85 transition-colors cursor-pointer"
              >
                <Copy size={16} />
                <span>Repetir padrão do mês anterior</span>
              </motion.button>
            )}
          </AnimatePresence>
        </section>

        {/* 3. Seleção Direta dos Dias da Semana (Seg a Dom) */}
        <section
          aria-label="Dias da semana programados"
          className="rounded-[28px] bg-surface-container border border-outline-variant/60 p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays size={18} className="text-primary-text" />
              <h2 className="m3-title-medium text-on-surface">
                Dias da semana
              </h2>
            </div>

            <button
              type="button"
              onClick={handleToggleAllWeekdays}
              className="m3-label-medium text-primary-text hover:underline cursor-pointer"
            >
              {allWeekdaysSelected ? 'Limpar' : 'Todos os dias'}
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAY_BUTTONS.map((weekday) => {
              const isSelected = selectedWeekdaysSet.has(weekday.index);

              return (
                <motion.button
                  key={weekday.index}
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  animate={{ scale: isSelected ? 1 : 0.98 }}
                  transition={expressiveFastSpatial}
                  onClick={() => handleToggleWeekday(weekday.index)}
                  aria-label={weekday.label}
                  aria-pressed={isSelected}
                  className={`h-11 rounded-2xl m3-label-medium flex items-center justify-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-primary text-on-primary shadow-xs'
                      : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest'
                  }`}
                >
                  {weekday.short}
                </motion.button>
              );
            })}
          </div>
        </section>
        </div>

        {/* Coluna direita — Resumo do ritmo + Ações (fixa ao rolar no lg) */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-[calc(env(safe-area-inset-top,0px)+88px)]">
        {/* 4. Resumo Limpo em 1 Card (sem caixas aninhadas) */}
        <section
          aria-label="Resumo em tempo real"
          className="rounded-[28px] bg-surface-container border border-outline-variant/60 p-5 space-y-3"
        >
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <span className="m3-title-small text-on-surface">Resumo</span>
            <span className="m3-body-small tabular-nums text-on-surface-variant">
              <strong className="font-semibold text-on-surface">
                {previewStats.plannedCount}{' '}
                {previewStats.plannedCount === 1 ? 'dia' : 'dias'}
              </strong>{' '}
              no mês
              {previewStats.isCurrentMonth && (
                <>
                  {' · '}
                  <strong className="font-semibold text-on-surface">
                    {previewStats.remainingPlannedDays}{' '}
                    {previewStats.remainingPlannedDays === 1
                      ? 'restante'
                      : 'restantes'}
                  </strong>
                </>
              )}
            </span>
          </div>

          {draftGoalMinutes > 0 && previewStats.plannedCount > 0 ? (
            <div className="grid grid-cols-2 divide-x divide-outline-variant/50 pt-3 border-t border-outline-variant/50">
              <div className="pr-3 space-y-0.5">
                <span className="m3-label-small text-on-surface-variant block">
                  Média planejada
                </span>
                <span className="m3-title-medium tabular-nums text-primary-text block">
                  {formatMinutes(previewStats.plannedAvgMinutes)} / dia
                </span>
              </div>

              <div className="pl-3 space-y-0.5">
                {previewStats.isCurrentMonth ? (
                  <>
                    <span className="m3-label-small text-on-surface-variant block">
                      Ritmo atual
                    </span>
                    {previewStats.isGoalReached ? (
                      <span className="m3-title-small text-success block">
                        Meta batida!
                      </span>
                    ) : previewStats.remainingPlannedDays > 0 ? (
                      <span className="m3-title-medium tabular-nums text-on-surface block">
                        {formatMinutes(previewStats.currentPaceMinutes)} / dia
                      </span>
                    ) : (
                      <span className="m3-body-small tabular-nums text-on-surface-variant block">
                        Sem dias restantes
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <span className="m3-label-small text-on-surface-variant block">
                      Meta do mês
                    </span>
                    <span className="m3-title-medium tabular-nums text-on-surface block">
                      {formatMinutes(draftGoalMinutes)}
                    </span>
                  </>
                )}
              </div>
            </div>
          ) : (
            <p className="m3-body-small text-on-surface-variant pt-1">
              Defina a meta em horas e marque os dias da semana para calcular sua
              média diária.
            </p>
          )}
        </section>

        {/* 5. Ações: Salvar Programação & Limpar Mês */}
        <section className="space-y-2.5 pt-1">
          <motion.button
            type="button"
            disabled={!hasUnsavedChanges || saveSchedule.isPending}
            whileTap={hasUnsavedChanges ? { scale: 0.97 } : undefined}
            transition={expressiveFastSpatial}
            onClick={handleSave}
            className={`w-full h-14 px-6 rounded-full m3-title-medium flex items-center justify-center gap-2 transition-all ${
              hasUnsavedChanges
                ? 'bg-primary text-on-primary shadow-sm cursor-pointer'
                : 'bg-surface-container-highest text-on-surface-variant opacity-65 cursor-default'
            }`}
          >
            <Check size={19} strokeWidth={2.5} />
            <span>
              {saveSchedule.isPending
                ? 'Salvando...'
                : hasUnsavedChanges
                  ? 'Salvar programação'
                  : 'Programação sincronizada'}
            </span>
          </motion.button>

          {hasAnyScheduleOrDraft && (
            <AnimatePresence mode="wait" initial={false}>
              {!confirmingClear ? (
                <motion.button
                  key="clear-trigger"
                  type="button"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={standardFastEffects}
                  onClick={() => setConfirmingClear(true)}
                  className="w-full h-11 rounded-full text-on-surface-variant m3-label-large flex items-center justify-center gap-1.5 hover:bg-surface-container-high transition-colors cursor-pointer"
                >
                  {schedule ? (
                    <>
                      <Trash2 size={15} />
                      <span>Limpar programação do mês</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw size={15} />
                      <span>Limpar seleção</span>
                    </>
                  )}
                </motion.button>
              ) : (
                <motion.div
                  key="clear-confirm"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={expressiveFastSpatial}
                  className="rounded-2xl bg-error-container text-on-error-container p-3 flex items-center justify-between gap-3"
                >
                  <span className="m3-label-large pl-1">
                    Limpar {formatYearMonthLabel(selectedMonth)}?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmingClear(false)}
                      className="h-9 px-3.5 rounded-full bg-surface-container-lowest/85 text-on-surface m3-label-medium cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleClearMonth}
                      disabled={clearSchedule.isPending}
                      className="h-9 px-4 rounded-full bg-error text-on-error m3-label-medium cursor-pointer"
                    >
                      Limpar
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </section>
        </div>
        </div>
      </motion.div>

      {/* M3 Floating Snackbar above Floating Navigation Dock */}
      <AnimatePresence>
        {snackbar && (
          <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+92px)] md:bottom-[calc(env(safe-area-inset-bottom,0px)+24px)] inset-x-0 z-40 px-4 md:pl-[100px] md:pr-8 pointer-events-none flex justify-center">
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={expressiveFastSpatial}
              role="status"
              aria-live="polite"
              className={`pointer-events-auto max-w-md w-full rounded-2xl px-4 py-3 shadow-lg flex items-center justify-between gap-3 ${
                snackbar.tone === 'error'
                  ? 'bg-error-container text-on-error-container'
                  : 'bg-inverse-surface text-inverse-on-surface'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {snackbar.tone === 'error' ? (
                  <AlertCircle size={18} className="shrink-0" />
                ) : (
                  <Check size={18} className="shrink-0 text-inverse-primary" />
                )}
                <span className="m3-body-medium">{snackbar.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setSnackbar(null)}
                className={`m3-label-large shrink-0 cursor-pointer ${
                  snackbar.tone === 'error'
                    ? 'text-on-error-container'
                    : 'text-inverse-primary'
                }`}
              >
                OK
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
