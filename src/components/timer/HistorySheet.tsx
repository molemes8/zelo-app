import { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Clock, PenLine, X } from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useSheetPanelMotion } from '../../hooks/useMediaQuery';
import { getCategoryMeta, splitFieldAndLdcMinutes } from '../../lib/categories';
import {
  formatFriendlyDate,
  formatMinutes,
  formatYearMonthLabel,
} from '../../lib/dateUtils';
import {
  backdropExitTransition,
  expressiveDefaultSpatial,
  expressiveFastSpatial,
  sheetExitTransition,
  standardFastEffects,
} from '../../lib/motion';
import type { TimeEntry } from '../../types/database';

interface HistorySheetProps {
  open: boolean;
  yearMonth: string;
  entries: TimeEntry[];
  totalMinutes: number;
  onClose: () => void;
  onSelectEntry: (entry: TimeEntry) => void;
}

export function HistorySheet({
  open,
  yearMonth,
  entries,
  totalMinutes,
  onClose,
  onSelectEntry,
}: HistorySheetProps) {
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

  const { fieldMinutes, ldcMinutes } = useMemo(
    () => splitFieldAndLdcMinutes(entries),
    [entries],
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="history-sheet"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', transition: sheetExitTransition }}
          className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="history-sheet-title"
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
            <div className="shrink-0 px-5 pt-3 pb-4 border-b border-outline-variant/25 space-y-2.5">
              <div className="flex justify-center pb-0.5">
                <div className="h-1 w-10 rounded-full bg-outline-variant md:invisible" />
              </div>

              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2
                    id="history-sheet-title"
                    className="m3-title-large text-on-surface"
                  >
                    Histórico de {formatYearMonthLabel(yearMonth)}
                  </h2>
                  {ldcMinutes > 0 ? (
                    <p className="m3-body-small text-on-surface-variant mt-1 tabular-nums leading-relaxed">
                      Campo:{' '}
                      <strong className="text-on-surface font-semibold">
                        {formatMinutes(fieldMinutes)}
                      </strong>{' '}
                      · LDC (crédito):{' '}
                      <strong className="text-on-surface font-semibold">
                        {formatMinutes(ldcMinutes)}
                      </strong>{' '}
                      · Total:{' '}
                      <strong className="text-primary-text font-semibold">
                        {formatMinutes(totalMinutes)}
                      </strong>
                    </p>
                  ) : (
                    <p className="m3-body-medium text-on-surface-variant mt-0.5 tabular-nums">
                      Total:{' '}
                      <strong className="text-primary-text font-semibold">
                        {formatMinutes(totalMinutes)}
                      </strong>{' '}
                      • {entries.length}{' '}
                      {entries.length === 1 ? 'registro' : 'registros'}
                    </p>
                  )}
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
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4">
              {entries.length === 0 ? (
                <div className="rounded-2xl bg-surface-container px-5 py-8 text-center space-y-1.5">
                  <div className="h-11 w-11 rounded-2xl bg-surface-container-high text-on-surface-variant flex items-center justify-center mx-auto">
                    <Clock size={20} />
                  </div>
                  <p className="m3-title-small text-on-surface">
                    Nenhum registro neste mês
                  </p>
                  <p className="m3-body-small text-on-surface-variant">
                    Use o cronômetro ou “Adicionar horas” para registrar.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {entries.map((entry) => {
                    const isPendingSync = entry.id.startsWith('temp-');
                    const catMeta = getCategoryMeta(entry.category);

                    return (
                      <button
                        key={entry.id}
                        type="button"
                        disabled={isPendingSync}
                        onClick={() => onSelectEntry(entry)}
                        className={`w-full text-left rounded-[20px] bg-surface-container border border-outline-variant/35 px-4 py-3.5 transition-colors ${
                          isPendingSync
                            ? 'opacity-80 cursor-default'
                            : 'hover:bg-surface-container-high cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            <span className="m3-title-small text-on-surface">
                              {formatFriendlyDate(entry.entry_date)}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full m3-label-small ${catMeta.badgeClassName}`}
                            >
                              {catMeta.label}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant m3-label-small">
                              {entry.source === 'timer' ? (
                                <>
                                  <Clock size={10} />
                                  Cronômetro
                                </>
                              ) : (
                                <>
                                  <PenLine size={10} />
                                  Manual
                                </>
                              )}
                            </span>
                          </div>

                          <span className="m3-title-medium tabular-nums text-primary-text shrink-0">
                            {formatMinutes(entry.duration_minutes)}
                          </span>
                        </div>

                        {entry.notes && (
                          <p className="m3-body-small text-on-surface-variant mt-1.5 line-clamp-2">
                            {entry.notes}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
