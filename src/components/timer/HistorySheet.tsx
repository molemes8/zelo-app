import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Clock, PenLine, X } from 'lucide-react';
import {
  formatFriendlyDate,
  formatMinutes,
  formatYearMonthLabel,
} from '../../lib/dateUtils';
import {
  expressiveDefaultSpatial,
  expressiveFastSpatial,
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
  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="history-sheet-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={standardFastEffects}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={expressiveDefaultSpatial}
            className="relative z-10 w-full max-w-lg max-h-[92dvh] flex flex-col rounded-t-[28px] bg-surface-container-low text-on-surface shadow-2xl border-t border-outline-variant/30 pb-safe"
          >
            {/* Fixed Header */}
            <div className="shrink-0 px-5 pt-3 pb-4 border-b border-outline-variant/25">
              <div className="flex justify-center pb-2.5">
                <div className="h-1 w-10 rounded-full bg-outline-variant" />
              </div>

              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2
                    id="history-sheet-title"
                    className="m3-title-large text-on-surface"
                  >
                    Histórico de {formatYearMonthLabel(yearMonth)}
                  </h2>
                  <p className="m3-body-medium text-on-surface-variant mt-0.5 tabular-nums">
                    Total:{' '}
                    <strong className="text-primary font-semibold">
                      {formatMinutes(totalMinutes)}
                    </strong>{' '}
                    • {entries.length}{' '}
                    {entries.length === 1 ? 'registro' : 'registros'}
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
            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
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
                          <div className="flex items-center gap-2 min-w-0 flex-wrap">
                            <span className="m3-title-small text-on-surface">
                              {formatFriendlyDate(entry.entry_date)}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full m3-label-small ${
                                entry.source === 'timer'
                                  ? 'bg-tertiary-container text-on-tertiary-container'
                                  : 'bg-secondary-container text-on-secondary-container'
                              }`}
                            >
                              {entry.source === 'timer' ? (
                                <>
                                  <Clock size={11} />
                                  Cronômetro
                                </>
                              ) : (
                                <>
                                  <PenLine size={11} />
                                  Manual
                                </>
                              )}
                            </span>
                          </div>

                          <span className="m3-title-medium tabular-nums text-primary shrink-0">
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
        </div>
      )}
    </AnimatePresence>
  );
}
