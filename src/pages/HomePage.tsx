import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  BarChart3,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  History,
  Pause,
  Play,
  Plus,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { CoupleProgressCard } from '../components/timer/CoupleProgressCard';
import {
  FinishTimerSheet,
  type FinishTimerConfirmPayload,
} from '../components/timer/FinishTimerSheet';
import { HistorySheet } from '../components/timer/HistorySheet';
import {
  ManualEntrySheet,
  type ManualEntrySavePayload,
} from '../components/timer/ManualEntrySheet';
import { MonthlyReportSheet } from '../components/timer/MonthlyReportSheet';
import { ServiceYearChartSheet } from '../components/timer/ServiceYearChartSheet';
import { useAuth } from '../contexts/AuthContext';
import { usePersistentTimer } from '../hooks/usePersistentTimer';
import {
  useMonthlySchedule,
  useMonthlyTimeEntries,
  useServiceYearEntries,
  useTimeEntryMutations,
} from '../hooks/useTimeEntries';
import {
  formatDurationMs,
  formatMinutes,
  formatYearMonthLabel,
  getLocalDateString,
  getLocalYearMonth,
  getYearMonthFromDate,
  shiftYearMonth,
} from '../lib/dateUtils';
import {
  computeMonthlyExpectedMinutes,
  computeServiceYearSummary,
  formatSignedMinutes,
  getPaceFeedback,
} from '../lib/paceFeedback';
import {
  expressiveDefaultSpatial,
  expressiveFastSpatial,
  standardFastEffects,
} from '../lib/motion';
import type { TimeEntry } from '../types/database';

export function HomePage() {
  const { profile } = useAuth();
  const isPioneer = Boolean(profile?.is_pioneer);
  const currentYearMonth = getLocalYearMonth();
  const [selectedMonth, setSelectedMonth] = useState(currentYearMonth);

  const {
    elapsedMs,
    isRunning,
    isPaused,
    start,
    pause,
    reset,
  } = usePersistentTimer();

  const { data: entries = [] } = useMonthlyTimeEntries(selectedMonth);
  const { data: schedule } = useMonthlySchedule(selectedMonth);
  const { data: serviceYearEntries = [] } = useServiceYearEntries(selectedMonth);
  const { addEntry, updateEntry, deleteEntry } = useTimeEntryMutations();

  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [finishSheetOpen, setFinishSheetOpen] = useState(false);
  const [manualSheetOpen, setManualSheetOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [reportSheetOpen, setReportSheetOpen] = useState(false);
  const [chartSheetOpen, setChartSheetOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isRunning || elapsedMs === 0) {
      setConfirmingDiscard(false);
    }
  }, [isRunning, elapsedMs]);

  const totalMonthMinutes = useMemo(
    () => entries.reduce((sum, entry) => sum + entry.duration_minutes, 0),
    [entries],
  );

  const goalStats = useMemo(() => {
    if (!schedule || schedule.goal_minutes <= 0) {
      return null;
    }

    const goalMinutes = schedule.goal_minutes;
    const remainingMinutes = Math.max(0, goalMinutes - totalMonthMinutes);
    const excessMinutes = Math.max(0, totalMonthMinutes - goalMinutes);
    const rawPercent = (totalMonthMinutes / goalMinutes) * 100;
    const clampedPercent = Math.min(100, Math.max(0, Math.round(rawPercent)));

    const todayStr = getLocalDateString();
    const upcomingDates = (schedule.planned_dates ?? []).filter(
      (dateStr) => dateStr >= todayStr,
    );
    const remainingPlannedDays = upcomingDates.length;
    const isOnlyToday =
      remainingPlannedDays === 1 && upcomingDates[0] === todayStr;

    const pacePerDayMinutes =
      remainingMinutes > 0 && remainingPlannedDays > 0
        ? Math.ceil(remainingMinutes / remainingPlannedDays)
        : 0;

    const expectedMinutes = computeMonthlyExpectedMinutes(
      selectedMonth,
      goalMinutes,
      schedule.planned_dates ?? [],
    );
    const balanceMinutes = totalMonthMinutes - expectedMinutes;
    const feedback = getPaceFeedback(
      balanceMinutes,
      totalMonthMinutes,
      goalMinutes,
      'month',
    );

    return {
      goalMinutes,
      remainingMinutes,
      excessMinutes,
      clampedPercent,
      isGoalReached: remainingMinutes === 0,
      remainingPlannedDays,
      isOnlyToday,
      pacePerDayMinutes,
      balanceMinutes,
      feedback,
    };
  }, [schedule, totalMonthMinutes, selectedMonth]);

  const serviceYearSummary = useMemo(() => {
    if (!isPioneer) return null;
    return computeServiceYearSummary(
      serviceYearEntries,
      selectedMonth,
      profile?.annual_goal_minutes ?? 36000,
    );
  }, [isPioneer, serviceYearEntries, selectedMonth, profile?.annual_goal_minutes]);

  const defaultManualDate =
    selectedMonth === currentYearMonth
      ? getLocalDateString()
      : `${selectedMonth}-01`;

  const handleOpenFinishSheet = () => {
    if (isRunning) {
      pause();
    }
    setConfirmingDiscard(false);
    setFinishSheetOpen(true);
  };

  const handleConfirmFinishTimer = (payload: FinishTimerConfirmPayload) => {
    setErrorMessage(null);
    setFinishSheetOpen(false);
    reset();

    const targetMonth = getYearMonthFromDate(payload.entry_date);
    if (targetMonth !== selectedMonth) {
      setSelectedMonth(targetMonth);
    }

    addEntry.mutate(
      {
        entry_date: payload.entry_date,
        duration_minutes: payload.duration_minutes,
        source: 'timer',
        category: payload.category,
        notes: payload.notes,
      },
      {
        onError: () => {
          setErrorMessage(
            'Não foi possível salvar o registro no servidor. Verifique sua conexão.',
          );
        },
      },
    );
  };

  const handleOpenAddManual = () => {
    setEditingEntry(null);
    setManualSheetOpen(true);
  };

  const handleOpenEditEntry = (entry: TimeEntry) => {
    setEditingEntry(entry);
    setManualSheetOpen(true);
  };

  const handleSaveManual = (payload: ManualEntrySavePayload) => {
    setErrorMessage(null);
    setManualSheetOpen(false);

    const targetMonth = getYearMonthFromDate(payload.entry_date);
    if (targetMonth !== selectedMonth) {
      setSelectedMonth(targetMonth);
    }

    if (editingEntry) {
      updateEntry.mutate(
        {
          id: editingEntry.id,
          previousEntryDate: editingEntry.entry_date,
          entry_date: payload.entry_date,
          duration_minutes: payload.duration_minutes,
          category: payload.category,
          notes: payload.notes,
        },
        {
          onError: () => {
            setErrorMessage('Não foi possível atualizar o registro.');
          },
        },
      );
    } else {
      addEntry.mutate(
        {
          entry_date: payload.entry_date,
          duration_minutes: payload.duration_minutes,
          source: 'manual',
          category: payload.category,
          notes: payload.notes,
        },
        {
          onError: () => {
            setErrorMessage('Não foi possível adicionar as horas.');
          },
        },
      );
    }

    setEditingEntry(null);
  };

  const handleDeleteEntry = (entry: TimeEntry) => {
    setErrorMessage(null);
    setManualSheetOpen(false);
    setEditingEntry(null);

    deleteEntry.mutate(
      { id: entry.id, entry_date: entry.entry_date },
      {
        onError: () => {
          setErrorMessage('Não foi possível excluir o registro.');
        },
      },
    );
  };

  const handleDiscardTimer = () => {
    setConfirmingDiscard(false);
    reset();
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={expressiveDefaultSpatial}
        className="space-y-4"
      >
        {/* Subtle Error Feedback */}
        <AnimatePresence>
          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={standardFastEffects}
              className="rounded-2xl bg-error-container text-on-error-container px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertCircle size={18} className="shrink-0" />
                <p className="m3-body-small">{errorMessage}</p>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="m3-label-medium underline shrink-0 cursor-pointer"
              >
                OK
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 1. Hero Card do Cronômetro */}
        <section
          aria-label="Cronômetro"
          className={`rounded-[28px] p-6 border transition-colors duration-300 ${
            isRunning
              ? 'bg-primary-container/65 border-primary/25 text-on-surface'
              : 'bg-surface-container-low border-outline-variant/40 text-on-surface'
          }`}
        >
          {/* Header status pill */}
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-highest/80 text-on-surface-variant">
              <span
                className={`h-2 w-2 rounded-full ${
                  isRunning
                    ? 'bg-tertiary animate-pulse'
                    : isPaused
                      ? 'bg-primary'
                      : 'bg-outline'
                }`}
              />
              <span className="m3-label-medium">
                {isRunning
                  ? 'Em andamento'
                  : isPaused
                    ? 'Pausado'
                    : 'Cronômetro'}
              </span>
            </div>

            <Clock
              size={18}
              className={isRunning ? 'text-primary-text' : 'text-on-surface-variant'}
            />
          </div>

          {/* Display Time */}
          <div className="text-center py-2 mb-6">
            <div
              aria-live="off"
              className="m3-display-large font-timer text-on-surface select-none whitespace-nowrap"
            >
              {formatDurationMs(elapsedMs)
                .split(':')
                .map((part, index) => (
                  <span key={index}>
                    {index > 0 && (
                      <span
                        className={`timer-colon ${isRunning ? 'timer-colon-live' : ''}`}
                      >
                        :
                      </span>
                    )}
                    {part}
                  </span>
                ))}
            </div>
          </div>

          {/* Morphing Main Control OR Paused Action Group */}
          <AnimatePresence mode="wait" initial={false}>
            {!isPaused ? (
              <motion.div
                key="primary-morph-wrapper"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={expressiveFastSpatial}
              >
                <motion.button
                  layout
                  type="button"
                  onClick={isRunning ? pause : start}
                  whileTap={{ scale: 0.96 }}
                  animate={{
                    borderRadius: isRunning ? 20 : 9999,
                  }}
                  transition={expressiveDefaultSpatial}
                  className={`w-full h-15 px-8 flex items-center justify-center gap-3 m3-title-medium transition-colors duration-300 cursor-pointer ${
                    isRunning
                      ? 'bg-tertiary-container text-on-tertiary-container'
                      : 'bg-primary text-on-primary shadow-sm'
                  }`}
                >
                  {isRunning ? (
                    <>
                      <Pause size={21} fill="currentColor" />
                      <span>Pausar</span>
                    </>
                  ) : (
                    <>
                      <Play size={21} fill="currentColor" />
                      <span>Iniciar</span>
                    </>
                  )}
                </motion.button>
              </motion.div>
            ) : (
              <motion.div
                key="paused-actions-wrapper"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={expressiveDefaultSpatial}
                className="space-y-2.5"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {!confirmingDiscard ? (
                    <motion.div
                      key="paused-buttons"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={standardFastEffects}
                      className="space-y-2.5"
                    >
                      {/* Highlighted Save button */}
                      <motion.button
                        type="button"
                        onClick={handleOpenFinishSheet}
                        whileTap={{ scale: 0.97 }}
                        transition={expressiveFastSpatial}
                        className="w-full h-14 px-6 rounded-full bg-primary text-on-primary m3-title-medium flex items-center justify-center gap-2.5 shadow-sm cursor-pointer"
                      >
                        <Check size={20} strokeWidth={2.5} />
                        <span>Salvar</span>
                      </motion.button>

                      {/* Continue & Discard row */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <motion.button
                          type="button"
                          onClick={start}
                          whileTap={{ scale: 0.96 }}
                          transition={expressiveFastSpatial}
                          className="h-12 px-4 rounded-full bg-secondary-container text-on-secondary-container m3-label-large flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Play size={16} fill="currentColor" />
                          <span>Continuar</span>
                        </motion.button>

                        <motion.button
                          type="button"
                          onClick={() => setConfirmingDiscard(true)}
                          whileTap={{ scale: 0.96 }}
                          transition={expressiveFastSpatial}
                          className="h-12 px-4 rounded-full bg-error-container/60 text-on-error-container m3-label-large flex items-center justify-center gap-2 hover:bg-error-container/85 transition-colors cursor-pointer"
                        >
                          <Trash2 size={16} />
                          <span>Descartar</span>
                        </motion.button>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="discard-confirm"
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      transition={expressiveFastSpatial}
                      className="rounded-[20px] bg-error-container text-on-error-container p-4 space-y-3"
                    >
                      <p className="m3-title-small text-center">
                        Descartar tempo marcado ({formatDurationMs(elapsedMs)})?
                      </p>
                      <div className="grid grid-cols-2 gap-2.5">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          transition={expressiveFastSpatial}
                          onClick={() => setConfirmingDiscard(false)}
                          className="h-11 rounded-full bg-surface-container-lowest/85 text-on-surface m3-label-large cursor-pointer"
                        >
                          Cancelar
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          transition={expressiveFastSpatial}
                          onClick={handleDiscardTimer}
                          className="h-11 rounded-full bg-error text-on-error m3-label-large cursor-pointer"
                        >
                          Sim, descartar
                        </motion.button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* 2. Card Resumo do Mês + Meta Dinâmica */}
        <section
          aria-label="Resumo do mês"
          className="rounded-[28px] bg-surface-container-low border border-outline-variant/40 p-5 space-y-5"
        >
          {/* Month Selector */}
          <div className="flex items-center justify-between gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={expressiveFastSpatial}
              onClick={() => setSelectedMonth((prev) => shiftYearMonth(prev, -1))}
              aria-label="Mês anterior"
              className="h-9 w-9 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center hover:bg-surface-container-highest transition-colors cursor-pointer"
            >
              <ChevronLeft size={19} />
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
              className="h-9 w-9 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center hover:bg-surface-container-highest transition-colors cursor-pointer"
            >
              <ChevronRight size={19} />
            </motion.button>
          </div>

          {/* Total Accumulated + Add Manual Hours CTA */}
          <div className="flex items-end justify-between gap-3 flex-wrap">
            <div>
              <span className="m3-label-medium text-on-surface-variant block mb-0.5">
                Total acumulado
              </span>
              <div className="m3-headline-large tabular-nums text-on-surface">
                {formatMinutes(totalMonthMinutes)}
              </div>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={expressiveFastSpatial}
              onClick={handleOpenAddManual}
              className="h-11 px-4 rounded-full bg-primary-container text-on-primary-container m3-label-large inline-flex items-center gap-1.5 hover:brightness-95 dark:hover:brightness-110 transition-all cursor-pointer shrink-0"
            >
              <Plus size={17} strokeWidth={2.5} />
              <span>Adicionar horas</span>
            </motion.button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={expressiveFastSpatial}
              onClick={() => setHistoryOpen(true)}
              className="h-11 px-4 rounded-full bg-secondary-container text-on-secondary-container m3-label-large flex items-center justify-between gap-1.5 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <History size={16} className="shrink-0" />
                <span className="truncate">Histórico ({entries.length})</span>
              </span>
              <ChevronRight size={16} className="shrink-0" />
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              transition={expressiveFastSpatial}
              onClick={() => setReportSheetOpen(true)}
              className="h-11 px-4 rounded-full bg-surface-container-high text-on-surface m3-label-large flex items-center justify-between gap-1.5 hover:bg-surface-container-highest transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <FileText size={16} className="shrink-0 text-primary-text" />
                <span className="truncate">Relatório</span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-on-surface-variant" />
            </motion.button>
          </div>

          {/* Dynamic Goal & Pace OR CTA to Schedule */}
          {goalStats ? (
            <div className="space-y-3.5 pt-1">
              {/* Progress Bar + Percentage */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="m3-label-medium text-on-surface-variant inline-flex items-center gap-1.5">
                    <Target size={14} className="text-tertiary" />
                    Meta: {formatMinutes(goalStats.goalMinutes)}
                  </span>
                  <span className="m3-label-large tabular-nums text-primary-text">
                    {goalStats.clampedPercent}%
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-valuenow={goalStats.clampedPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Progresso da meta mensal"
                  className="h-3 w-full rounded-full bg-surface-container-highest overflow-hidden"
                >
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${goalStats.clampedPercent}%` }}
                    transition={expressiveDefaultSpatial}
                    className={`h-full rounded-full ${
                      goalStats.isGoalReached ? 'bg-tertiary' : 'bg-primary'
                    }`}
                  />
                </div>

                {/* Micro-feedback chip do mês */}
                <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full m3-label-small tabular-nums ${goalStats.feedback.badgeClassName}`}
                  >
                    {goalStats.feedback.level === 'goal_reached' ||
                    goalStats.feedback.level === 'on_track'
                      ? goalStats.feedback.label
                      : `${goalStats.feedback.label} · ${formatSignedMinutes(goalStats.balanceMinutes)}`}
                  </span>
                  <span className="m3-body-small text-on-surface-variant truncate">
                    {goalStats.feedback.message}
                  </span>
                </div>
              </div>

              {/* Pace Highlight Card */}
              {goalStats.isGoalReached ? (
                <div className="rounded-2xl bg-tertiary-container/70 text-on-tertiary-container p-4 flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-tertiary text-on-tertiary flex items-center justify-center shrink-0">
                    <Sparkles size={19} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="m3-title-small">Meta batida!</span>
                      {goalStats.excessMinutes > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-surface-container-lowest/75 text-on-surface m3-label-small tabular-nums">
                          +{formatMinutes(goalStats.excessMinutes)}
                        </span>
                      )}
                    </div>
                    <p className="m3-body-small opacity-90 mt-0.5">
                      Excelente constância em {formatYearMonthLabel(selectedMonth)}.
                    </p>
                  </div>
                </div>
              ) : goalStats.remainingPlannedDays > 0 ? (
                <div className="rounded-2xl bg-surface-container p-4 border border-outline-variant/30 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="m3-label-medium text-on-surface-variant uppercase tracking-wide">
                      Ritmo para bater a meta
                    </span>
                    <span className="m3-label-small tabular-nums text-on-surface-variant">
                      Faltam {formatMinutes(goalStats.remainingMinutes)}
                    </span>
                  </div>
                  <p className="m3-title-medium text-on-surface tabular-nums">
                    <span className="text-primary-text">
                      {formatMinutes(goalStats.pacePerDayMinutes)} / dia
                    </span>{' '}
                    <span className="m3-body-medium text-on-surface-variant font-normal">
                      {goalStats.isOnlyToday
                        ? 'no dia programado de hoje'
                        : goalStats.remainingPlannedDays === 1
                          ? 'no próximo 1 dia programado'
                          : `nos próximos ${goalStats.remainingPlannedDays} dias`}
                    </span>
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl bg-surface-container p-4 border border-outline-variant/40 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="m3-label-medium text-on-surface-variant uppercase tracking-wide block">
                      Ritmo para bater a meta
                    </span>
                    <p className="m3-body-medium text-on-surface mt-1 tabular-nums">
                      Faltam{' '}
                      <strong className="font-semibold">
                        {formatMinutes(goalStats.remainingMinutes)}
                      </strong>
                      , sem dias programados restantes.
                    </p>
                  </div>
                  <Link
                    to="/programacao"
                    className="px-3 py-1.5 rounded-full bg-secondary-container text-on-secondary-container m3-label-medium shrink-0 hover:brightness-95 transition-all"
                  >
                    Ajustar
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/programacao"
              className="flex items-center justify-between gap-3 rounded-2xl bg-surface-container px-4 py-3.5 border border-outline-variant/30 hover:bg-surface-container-high transition-colors group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                  <CalendarDays size={18} />
                </div>
                <div className="min-w-0">
                  <p className="m3-label-large text-on-surface">
                    Definir meta do mês
                  </p>
                  <p className="m3-body-small text-on-surface-variant truncate">
                    Configure dias e horas na Programação para ver seu ritmo
                  </p>
                </div>
              </div>
              <ChevronRight
                size={18}
                className="text-on-surface-variant group-hover:translate-x-0.5 transition-transform shrink-0"
              />
            </Link>
          )}
        </section>

        {/* 3. Card Compacto Ano de Serviço (Pioneiro Regular — clicável para gráfico SVG) */}
        {serviceYearSummary && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.985 }}
            transition={expressiveFastSpatial}
            onClick={() => setChartSheetOpen(true)}
            aria-label={`Abrir gráfico do Ano de Serviço ${serviceYearSummary.range.label}`}
            className="w-full text-left rounded-[28px] bg-surface-container-low border border-outline-variant/40 p-5 space-y-3.5 hover:bg-surface-container/60 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <BarChart3 size={17} className="text-tertiary shrink-0" />
                <h2 className="m3-title-medium text-on-surface truncate">
                  Ano de Serviço {serviceYearSummary.range.label}
                </h2>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`px-2.5 py-0.5 rounded-full m3-label-small ${serviceYearSummary.feedback.badgeClassName}`}
                >
                  {serviceYearSummary.feedback.label}
                </span>
                <ChevronRight size={16} className="text-on-surface-variant" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2 tabular-nums">
                <span className="m3-title-small text-on-surface">
                  {formatMinutes(serviceYearSummary.totalServiceYearMinutes)}
                  <span className="m3-body-small text-on-surface-variant font-normal">
                    {' '}
                    / {formatMinutes(serviceYearSummary.annualGoalMinutes)}
                  </span>
                </span>
                <span className="m3-label-medium text-primary-text">
                  {serviceYearSummary.progressPercent}%
                </span>
              </div>

              <div
                role="progressbar"
                aria-valuenow={serviceYearSummary.progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progresso do ano de serviço"
                className="h-2 w-full rounded-full bg-surface-container-highest overflow-hidden"
              >
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${serviceYearSummary.progressPercent}%` }}
                  transition={expressiveDefaultSpatial}
                  className={`h-full rounded-full ${
                    serviceYearSummary.feedback.level === 'goal_reached'
                      ? 'bg-success'
                      : 'bg-tertiary'
                  }`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-0.5">
              <div className="rounded-2xl bg-surface-container px-3.5 py-2.5 space-y-0.5">
                <span className="m3-label-small text-on-surface-variant block">
                  Saldo no ritmo
                </span>
                <span className="m3-title-small tabular-nums text-on-surface block">
                  {formatSignedMinutes(serviceYearSummary.annualBalanceMinutes)}
                </span>
                {serviceYearSummary.range.monthIndex > 0 &&
                  serviceYearSummary.closedMonthsCarryover !== 0 && (
                    <span className="m3-body-small text-on-surface-variant tabular-nums block truncate">
                      Meses anteriores:{' '}
                      {formatSignedMinutes(
                        serviceYearSummary.closedMonthsCarryover,
                      )}
                    </span>
                  )}
              </div>

              <div className="rounded-2xl bg-surface-container px-3.5 py-2.5 space-y-0.5">
                <span className="m3-label-small text-on-surface-variant block">
                  Restante no ano
                </span>
                <span className="m3-title-small tabular-nums text-on-surface block">
                  {formatMinutes(serviceYearSummary.remainingForAnnualGoal)}
                </span>
                {serviceYearSummary.remainingForAnnualGoal > 0 &&
                  serviceYearSummary.remainingMonthsAfterCurrent > 0 && (
                    <span className="m3-body-small text-on-surface-variant tabular-nums block truncate">
                      ~
                      {formatMinutes(
                        serviceYearSummary.suggestedMonthlyAvgRemaining,
                      )}
                      /mês
                    </span>
                  )}
              </div>
            </div>
          </motion.button>
        )}

        {/* 4. Card Colapsável "Progresso do Casal" */}
        <CoupleProgressCard yearMonth={selectedMonth} />
      </motion.div>

      {/* Bottom Sheets */}
      <HistorySheet
        open={historyOpen}
        yearMonth={selectedMonth}
        entries={entries}
        totalMinutes={totalMonthMinutes}
        onClose={() => setHistoryOpen(false)}
        onSelectEntry={handleOpenEditEntry}
      />

      <MonthlyReportSheet
        open={reportSheetOpen}
        yearMonth={selectedMonth}
        entries={entries}
        onClose={() => setReportSheetOpen(false)}
      />

      {serviceYearSummary && (
        <ServiceYearChartSheet
          open={chartSheetOpen}
          selectedYearMonth={selectedMonth}
          entries={serviceYearEntries}
          summary={serviceYearSummary}
          onClose={() => setChartSheetOpen(false)}
        />
      )}

      <FinishTimerSheet
        open={finishSheetOpen}
        elapsedMs={elapsedMs}
        onClose={() => setFinishSheetOpen(false)}
        onConfirm={handleConfirmFinishTimer}
      />

      <ManualEntrySheet
        open={manualSheetOpen}
        entry={editingEntry}
        defaultDate={defaultManualDate}
        onClose={() => {
          setManualSheetOpen(false);
          setEditingEntry(null);
        }}
        onSave={handleSaveManual}
        onDelete={handleDeleteEntry}
      />
    </>
  );
}
