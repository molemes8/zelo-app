import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar, Check, UserCheck, X } from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useSheetPanelMotion } from '../../hooks/useMediaQuery';
import {
  addMonthsToLocalDate,
  getLocalDateString,
} from '../../lib/dateUtils';
import {
  backdropExitTransition,
  expressiveDefaultSpatial,
  expressiveFastSpatial,
  sheetExitTransition,
  standardFastEffects,
} from '../../lib/motion';
import type { ShepherdFamily, ShepherdVisit } from '../../types/database';

export interface RecordShepherdVisitConfirmPayload {
  visit_date: string;
  companion: string;
  summary: string;
  next_visit_date: string | null;
}

interface RecordShepherdVisitSheetProps {
  open: boolean;
  family: ShepherdFamily | null;
  editingVisit?: ShepherdVisit | null;
  onClose: () => void;
  onConfirm: (payload: RecordShepherdVisitConfirmPayload) => void;
}

export function RecordShepherdVisitSheet({
  open,
  family,
  editingVisit = null,
  onClose,
  onConfirm,
}: RecordShepherdVisitSheetProps) {
  const isEditing = Boolean(editingVisit);

  const [visitDate, setVisitDate] = useState(() => getLocalDateString());
  const [companion, setCompanion] = useState('');
  const [summary, setSummary] = useState('');
  const [nextVisitDate, setNextVisitDate] = useState(() =>
    addMonthsToLocalDate(getLocalDateString(), 8),
  );

  useEffect(() => {
    if (!open) return;

    if (editingVisit) {
      setVisitDate(editingVisit.visit_date);
      setCompanion(editingVisit.companion ?? '');
      setSummary(editingVisit.summary ?? '');
      setNextVisitDate(
        family?.next_visit_date ??
          addMonthsToLocalDate(editingVisit.visit_date, 8),
      );
    } else {
      const today = getLocalDateString();
      setVisitDate(today);
      setCompanion('');
      setSummary('');
      setNextVisitDate(addMonthsToLocalDate(today, 8));
    }
  }, [open, family, editingVisit]);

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

  const isValid = Boolean(visitDate);

  const handleVisitDateChange = (newDate: string) => {
    setVisitDate(newDate);
    if (!isEditing && /^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
      setNextVisitDate(addMonthsToLocalDate(newDate, 8));
    }
  };

  const handleQuickNextMonths = (months: number) => {
    const baseDate = visitDate || getLocalDateString();
    setNextVisitDate(addMonthsToLocalDate(baseDate, months));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isValid) return;

    const baseDate = visitDate || getLocalDateString();
    onConfirm({
      visit_date: visitDate,
      companion: companion.trim(),
      summary: summary.trim(),
      next_visit_date: nextVisitDate || addMonthsToLocalDate(baseDate, 8),
    });
  };

  const baseDate = visitDate || getLocalDateString();
  const plus6Date = addMonthsToLocalDate(baseDate, 6);
  const plus8Date = addMonthsToLocalDate(baseDate, 8);
  const plus12Date = addMonthsToLocalDate(baseDate, 12);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="record-shepherd-visit-sheet"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', transition: sheetExitTransition }}
          className="fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="record-shepherd-visit-title"
        >
          {/* Scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, pointerEvents: 'none', transition: backdropExitTransition }}
            transition={standardFastEffects}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          {/* Bottom Sheet */}
          <motion.div
            {...panelMotion}
            transition={expressiveDefaultSpatial}
            className="sheet-panel relative z-10 w-full max-w-lg md:max-w-xl max-h-[90dvh] md:max-h-[85dvh] overflow-y-auto overscroll-contain rounded-t-[28px] md:rounded-[28px] bg-surface-container-low text-on-surface shadow-2xl border-t md:border border-outline-variant/30 pb-safe"
          >
            {/* Drag Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="h-1 w-10 rounded-full bg-outline-variant md:invisible" />
            </div>

            <form onSubmit={handleSubmit} className="px-5 pt-2 pb-6 space-y-4">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2
                    id="record-shepherd-visit-title"
                    className="m3-title-large text-on-surface"
                  >
                    {isEditing
                      ? 'Editar visita de pastoreio'
                      : 'Registrar visita de pastoreio'}
                  </h2>
                  {family && (
                    <p className="m3-body-small text-on-surface-variant truncate mt-0.5">
                      {family.family_name}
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

              {/* Data da visita */}
              <label className="block space-y-1.5">
                <span className="m3-label-large text-on-surface-variant flex items-center gap-1.5">
                  <Calendar size={15} />
                  Data da visita
                </span>
                <input
                  type="date"
                  value={visitDate}
                  onChange={(e) => handleVisitDateChange(e.target.value)}
                  required
                  className="w-full h-12 rounded-2xl bg-surface-container px-4 m3-body-large tabular-nums text-on-surface border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
                />
              </label>

              {/* Acompanhante */}
              <label className="block space-y-1.5">
                <span className="m3-label-large text-on-surface-variant flex items-center gap-1.5">
                  <UserCheck size={15} />
                  Acompanhante
                </span>
                <input
                  type="text"
                  value={companion}
                  onChange={(e) => setCompanion(e.target.value)}
                  placeholder="Ex: Irmão Marcos (ancião / servo)"
                  maxLength={100}
                  className="w-full h-12 rounded-2xl bg-surface-container px-4 m3-body-medium text-on-surface placeholder:text-on-surface-variant/60 border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
                />
              </label>

              {/* Anotações de acompanhamento */}
              <label className="block space-y-1.5">
                <span className="m3-label-large text-on-surface-variant">
                  Anotações de acompanhamento
                </span>
                <textarea
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Textos considerados, pontos de encorajamento, acompanhamento futuro..."
                  maxLength={800}
                  className="w-full rounded-2xl bg-surface-container px-4 py-3 m3-body-medium text-on-surface placeholder:text-on-surface-variant/60 border border-outline-variant/40 focus:border-primary focus:outline-none resize-none transition-colors"
                />
              </label>

              {/* Próxima visita (+8 meses padrão) */}
              {!isEditing && (
                <div className="space-y-2">
                  <span className="m3-label-large text-on-surface-variant block">
                    Próxima visita
                  </span>

                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      {
                        label: '+8 meses (padrão)',
                        months: 8,
                        target: plus8Date,
                      },
                      { label: '+6 meses', months: 6, target: plus6Date },
                      { label: '+12 meses', months: 12, target: plus12Date },
                    ].map((chip) => {
                      const isSelected = nextVisitDate === chip.target;
                      return (
                        <motion.button
                          key={chip.label}
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          transition={expressiveFastSpatial}
                          onClick={() => handleQuickNextMonths(chip.months)}
                          className={`h-9 px-2 rounded-full m3-label-medium transition-colors cursor-pointer truncate ${
                            isSelected
                              ? 'bg-secondary-container text-on-secondary-container'
                              : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest'
                          }`}
                        >
                          {chip.label}
                        </motion.button>
                      );
                    })}
                  </div>

                  <input
                    type="date"
                    value={nextVisitDate}
                    onChange={(e) => setNextVisitDate(e.target.value)}
                    required
                    aria-label="Data da próxima visita"
                    className="w-full h-12 rounded-2xl bg-surface-container px-4 m3-body-medium tabular-nums text-on-surface border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
                  />

                  <p className="m3-body-small text-on-surface-variant">
                    Calculado automaticamente: +8 meses
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center gap-3 pt-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={expressiveFastSpatial}
                  onClick={onClose}
                  className="h-12 px-5 rounded-full bg-surface-container-high text-on-surface m3-label-large hover:bg-surface-container-highest transition-colors cursor-pointer"
                >
                  Cancelar
                </motion.button>

                <motion.button
                  type="submit"
                  disabled={!isValid}
                  whileTap={{ scale: 0.97 }}
                  transition={expressiveFastSpatial}
                  className="flex-1 h-12 px-6 rounded-full bg-primary text-on-primary m3-label-large flex items-center justify-center gap-2 disabled:opacity-45 transition-opacity cursor-pointer"
                >
                  <Check size={18} />
                  <span>
                    {isEditing ? 'Salvar alterações' : 'Salvar visita'}
                  </span>
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
