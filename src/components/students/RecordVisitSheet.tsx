import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, Calendar, Check, X } from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useSheetPanelMotion } from '../../hooks/useMediaQuery';
import {
  addDaysToLocalDate,
  getLocalDateString,
} from '../../lib/dateUtils';
import {
  backdropExitTransition,
  expressiveDefaultSpatial,
  expressiveFastSpatial,
  sheetExitTransition,
  standardFastEffects,
} from '../../lib/motion';
import type { Student, StudentVisit } from '../../types/database';

export interface RecordVisitConfirmPayload {
  visit_date: string;
  summary: string;
  next_visit_date: string | null;
  current_lesson: string;
}

interface RecordVisitSheetProps {
  open: boolean;
  student: Student | null;
  editingVisit?: StudentVisit | null;
  onClose: () => void;
  onConfirm: (payload: RecordVisitConfirmPayload) => void;
}

export function RecordVisitSheet({
  open,
  student,
  editingVisit = null,
  onClose,
  onConfirm,
}: RecordVisitSheetProps) {
  const isEditing = Boolean(editingVisit);

  const [visitDate, setVisitDate] = useState(() => getLocalDateString());
  const [currentLesson, setCurrentLesson] = useState('');
  const [summary, setSummary] = useState('');
  const [nextVisitDate, setNextVisitDate] = useState('');

  useEffect(() => {
    if (!open) return;

    if (editingVisit) {
      setVisitDate(editingVisit.visit_date);
      setSummary(editingVisit.summary ?? '');
      setCurrentLesson(student?.current_lesson ?? '');
      setNextVisitDate(student?.next_visit_date ?? '');
    } else {
      const today = getLocalDateString();
      setVisitDate(today);
      setCurrentLesson(student?.current_lesson ?? '');
      setSummary('');
      setNextVisitDate(addDaysToLocalDate(today, 7));
    }
  }, [open, student, editingVisit]);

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

  const handleQuickNextVisit = (days: number | null) => {
    if (days === null) {
      setNextVisitDate('');
      return;
    }
    const baseDate = visitDate || getLocalDateString();
    setNextVisitDate(addDaysToLocalDate(baseDate, days));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isValid) return;

    onConfirm({
      visit_date: visitDate,
      summary: summary.trim(),
      next_visit_date: nextVisitDate || null,
      current_lesson: currentLesson.trim(),
    });
  };

  const plus7Date = addDaysToLocalDate(visitDate || getLocalDateString(), 7);
  const plus14Date = addDaysToLocalDate(visitDate || getLocalDateString(), 14);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="record-visit-sheet"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', transition: sheetExitTransition }}
          className="fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="record-visit-sheet-title"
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
                    id="record-visit-sheet-title"
                    className="m3-title-large text-on-surface"
                  >
                    {isEditing ? 'Editar visita' : 'Registrar visita'}
                  </h2>
                  {student && (
                    <p className="m3-body-small text-on-surface-variant truncate mt-0.5">
                      {student.name}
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

              {/* Visit Date */}
              <label className="block space-y-1.5">
                <span className="m3-label-large text-on-surface-variant flex items-center gap-1.5">
                  <Calendar size={15} />
                  Data da visita
                </span>
                <input
                  type="date"
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  required
                  className="w-full h-12 rounded-2xl bg-surface-container px-4 m3-body-large tabular-nums text-on-surface border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
                />
              </label>

              {/* Current Lesson (for new visits) */}
              {!isEditing && (
                <label className="block space-y-1.5">
                  <span className="m3-label-large text-on-surface-variant flex items-center gap-1.5">
                    <BookOpen size={15} />
                    Lição / Capítulo atualizado
                  </span>
                  <input
                    type="text"
                    value={currentLesson}
                    onChange={(e) => setCurrentLesson(e.target.value)}
                    placeholder="Ex: Lição 13"
                    maxLength={80}
                    className="w-full h-12 rounded-2xl bg-surface-container px-4 m3-body-medium text-on-surface placeholder:text-on-surface-variant/60 border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
                  />
                </label>
              )}

              {/* Summary */}
              <label className="block space-y-1.5">
                <span className="m3-label-large text-on-surface-variant">
                  Resumo do que foi considerado
                </span>
                <textarea
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Ex: Consideramos o parágrafo 4 e combinamos de ler o texto..."
                  maxLength={500}
                  className="w-full rounded-2xl bg-surface-container px-4 py-3 m3-body-medium text-on-surface placeholder:text-on-surface-variant/60 border border-outline-variant/40 focus:border-primary focus:outline-none resize-none transition-colors"
                />
              </label>

              {/* Next Visit Date + Quick Chips (for new visits) */}
              {!isEditing && (
                <div className="space-y-2">
                  <span className="m3-label-large text-on-surface-variant block">
                    Próxima visita
                  </span>

                  <div className="grid grid-cols-3 gap-2">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      transition={expressiveFastSpatial}
                      onClick={() => handleQuickNextVisit(7)}
                      className={`h-9 rounded-full m3-label-medium transition-colors cursor-pointer ${
                        nextVisitDate === plus7Date
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest'
                      }`}
                    >
                      +7 dias
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      transition={expressiveFastSpatial}
                      onClick={() => handleQuickNextVisit(14)}
                      className={`h-9 rounded-full m3-label-medium transition-colors cursor-pointer ${
                        nextVisitDate === plus14Date
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest'
                      }`}
                    >
                      +14 dias
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      transition={expressiveFastSpatial}
                      onClick={() => handleQuickNextVisit(null)}
                      className={`h-9 rounded-full m3-label-medium transition-colors cursor-pointer ${
                        nextVisitDate === ''
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest'
                      }`}
                    >
                      Sem data
                    </motion.button>
                  </div>

                  <input
                    type="date"
                    value={nextVisitDate}
                    onChange={(e) => setNextVisitDate(e.target.value)}
                    aria-label="Data da próxima visita"
                    className="w-full h-12 rounded-2xl bg-surface-container px-4 m3-body-medium tabular-nums text-on-surface border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
                  />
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
