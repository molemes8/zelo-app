import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  Check,
  Clock,
  PenLine,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useSheetPanelMotion } from '../../hooks/useMediaQuery';
import { TIME_ENTRY_CATEGORIES } from '../../lib/categories';
import { formatMinutes, getLocalDateString } from '../../lib/dateUtils';
import {
  backdropExitTransition,
  expressiveDefaultSpatial,
  expressiveFastSpatial,
  sheetExitTransition,
  standardFastEffects,
} from '../../lib/motion';
import type { TimeEntry, TimeEntryCategory } from '../../types/database';

export interface ManualEntrySavePayload {
  entry_date: string;
  duration_minutes: number;
  category: TimeEntryCategory;
  notes: string;
}

interface ManualEntrySheetProps {
  open: boolean;
  entry: TimeEntry | null;
  defaultDate?: string;
  onClose: () => void;
  onSave: (payload: ManualEntrySavePayload) => void;
  onDelete?: (entry: TimeEntry) => void;
}

const QUICK_CHIPS = [
  { label: '+15m', minutes: 15 },
  { label: '+30m', minutes: 30 },
  { label: '+1h', minutes: 60 },
  { label: '+2h', minutes: 120 },
] as const;

export function ManualEntrySheet({
  open,
  entry,
  defaultDate,
  onClose,
  onSave,
  onDelete,
}: ManualEntrySheetProps) {
  const isEditing = Boolean(entry);

  const [hoursStr, setHoursStr] = useState('0');
  const [minutesStr, setMinutesStr] = useState('0');
  const [entryDate, setEntryDate] = useState(() => defaultDate ?? getLocalDateString());
  const [category, setCategory] = useState<TimeEntryCategory>('convencional');
  const [notes, setNotes] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (entry) {
      setHoursStr(String(Math.floor(entry.duration_minutes / 60)));
      setMinutesStr(String(entry.duration_minutes % 60));
      setEntryDate(entry.entry_date);
      setCategory(entry.category ?? 'convencional');
      setNotes(entry.notes ?? '');
    } else {
      setHoursStr('0');
      setMinutesStr('0');
      setEntryDate(defaultDate ?? getLocalDateString());
      setCategory('convencional');
      setNotes('');
    }
    setConfirmingDelete(false);
  }, [open, entry, defaultDate]);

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

  const parsedHours = Math.max(0, Number.parseInt(hoursStr || '0', 10) || 0);
  const parsedMinutes = Math.max(0, Number.parseInt(minutesStr || '0', 10) || 0);
  const totalMinutes = parsedHours * 60 + parsedMinutes;
  const isValid = totalMinutes >= 1 && Boolean(entryDate);

  const addQuickMinutes = (delta: number) => {
    const nextTotal = Math.min(99 * 60 + 59, totalMinutes + delta);
    setHoursStr(String(Math.floor(nextTotal / 60)));
    setMinutesStr(String(nextTotal % 60));
  };

  const handleClearDuration = () => {
    setHoursStr('0');
    setMinutesStr('0');
  };

  const handleHoursChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setHoursStr(digits);
  };

  const handleMinutesChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 3);
    if (!digits) {
      setMinutesStr('');
      return;
    }
    const val = Number.parseInt(digits, 10);
    if (val >= 60) {
      const carryHours = Math.min(99, parsedHours + Math.floor(val / 60));
      setHoursStr(String(carryHours));
      setMinutesStr(String(val % 60));
    } else {
      setMinutesStr(String(val));
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isValid) return;

    onSave({
      entry_date: entryDate,
      duration_minutes: totalMinutes,
      category,
      notes: notes.trim(),
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="manual-entry-sheet"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', transition: sheetExitTransition }}
          className="fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="manual-entry-sheet-title"
        >
          {/* Scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, pointerEvents: 'none', transition: backdropExitTransition }}
            transition={standardFastEffects}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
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

            <form onSubmit={handleSubmit} className="px-5 pt-2 pb-6 space-y-5">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2
                      id="manual-entry-sheet-title"
                      className="m3-title-large text-on-surface"
                    >
                      {isEditing ? 'Editar registro' : 'Adicionar horas'}
                    </h2>
                    {entry && (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full m3-label-small ${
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
                    )}
                  </div>
                  <p className="m3-body-small text-on-surface-variant mt-0.5">
                    {isEditing
                      ? 'Altere o tempo, data ou observações'
                      : 'Registre horas rapidamente com os atalhos ou valores exatos'}
                  </p>
                </div>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  transition={expressiveFastSpatial}
                  onClick={onClose}
                  aria-label="Fechar"
                  className="h-9 w-9 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center hover:bg-surface-container-highest transition-colors cursor-pointer"
                >
                  <X size={18} />
                </motion.button>
              </div>

              {/* Quick Increment Chips */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="m3-label-large text-on-surface-variant">
                    Atalhos rápidos
                  </span>
                  {totalMinutes > 0 && (
                    <button
                      type="button"
                      onClick={handleClearDuration}
                      className="inline-flex items-center gap-1 m3-label-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
                    >
                      <RotateCcw size={13} />
                      Zerar
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {QUICK_CHIPS.map((chip) => (
                    <motion.button
                      key={chip.label}
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      transition={expressiveFastSpatial}
                      onClick={() => addQuickMinutes(chip.minutes)}
                      className="h-10 rounded-full bg-secondary-container text-on-secondary-container m3-label-large tabular-nums hover:brightness-95 dark:hover:brightness-110 transition-all cursor-pointer"
                    >
                      {chip.label}
                    </motion.button>
                  ))}
                </div>
              </div>

              {/* Hours & Minutes Inputs */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="m3-label-large text-on-surface-variant">
                    Duração
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container m3-label-medium tabular-nums">
                    {totalMinutes >= 1 ? formatMinutes(totalMinutes) : '0min'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="rounded-2xl bg-surface-container px-4 py-3 border border-outline-variant/40 focus-within:border-primary transition-colors block">
                    <span className="m3-label-small text-on-surface-variant block mb-1">
                      Horas
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={hoursStr}
                        onChange={(e) => handleHoursChange(e.target.value)}
                        placeholder="0"
                        className="w-full bg-transparent m3-headline-small tabular-nums text-on-surface focus:outline-none"
                      />
                      <span className="m3-label-medium text-on-surface-variant">
                        h
                      </span>
                    </div>
                  </label>

                  <label className="rounded-2xl bg-surface-container px-4 py-3 border border-outline-variant/40 focus-within:border-primary transition-colors block">
                    <span className="m3-label-small text-on-surface-variant block mb-1">
                      Minutos
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={minutesStr}
                        onChange={(e) => handleMinutesChange(e.target.value)}
                        placeholder="0"
                        className="w-full bg-transparent m3-headline-small tabular-nums text-on-surface focus:outline-none"
                      />
                      <span className="m3-label-medium text-on-surface-variant">
                        min
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Modalidade (M3 Filter Chips) */}
              <div className="space-y-2">
                <span className="m3-label-large text-on-surface-variant block">
                  Modalidade
                </span>
                <div className="flex flex-wrap gap-2">
                  {TIME_ENTRY_CATEGORIES.map((item) => {
                    const isSelected = category === item.value;
                    return (
                      <motion.button
                        key={item.value}
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        transition={expressiveFastSpatial}
                        onClick={() => setCategory(item.value)}
                        className={`h-9 px-3.5 rounded-full m3-label-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          isSelected
                            ? item.chipActiveClassName
                            : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest'
                        }`}
                      >
                        {isSelected && <Check size={13} strokeWidth={2.5} />}
                        <span>{item.label}</span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Local Date Selector */}
              <label className="block space-y-1.5">
                <span className="m3-label-large text-on-surface-variant flex items-center gap-1.5">
                  <Calendar size={15} />
                  Data
                </span>
                <input
                  type="date"
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  required
                  className="w-full h-12 rounded-2xl bg-surface-container px-4 m3-body-large tabular-nums text-on-surface border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
                />
              </label>

              {/* Optional Note */}
              <label className="block space-y-1.5">
                <span className="m3-label-large text-on-surface-variant">
                  Nota (opcional)
                </span>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Testemunho público, revisitas, estudo..."
                  maxLength={300}
                  className="w-full rounded-2xl bg-surface-container px-4 py-3 m3-body-medium text-on-surface placeholder:text-on-surface-variant/60 border border-outline-variant/40 focus:border-primary focus:outline-none resize-none transition-colors"
                />
              </label>

              {/* Delete section (Edit mode only) */}
              {isEditing && entry && onDelete && (
                <div className="pt-1">
                  <AnimatePresence mode="wait" initial={false}>
                    {!confirmingDelete ? (
                      <motion.button
                        key="delete-trigger"
                        type="button"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={standardFastEffects}
                        onClick={() => setConfirmingDelete(true)}
                        className="w-full h-11 rounded-2xl bg-error-container/50 text-on-error-container m3-label-large flex items-center justify-center gap-2 hover:bg-error-container/80 transition-colors cursor-pointer"
                      >
                        <Trash2 size={16} />
                        <span>Excluir registro</span>
                      </motion.button>
                    ) : (
                      <motion.div
                        key="delete-confirm"
                        initial={{ opacity: 0, scale: 0.97 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.97 }}
                        transition={expressiveFastSpatial}
                        className="rounded-2xl bg-error-container text-on-error-container p-3 flex items-center justify-between gap-3"
                      >
                        <span className="m3-label-large pl-1">
                          Excluir este registro?
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmingDelete(false)}
                            className="h-9 px-3.5 rounded-full bg-surface-container-lowest/80 text-on-surface m3-label-medium cursor-pointer"
                          >
                            Não
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(entry)}
                            className="h-9 px-4 rounded-full bg-error text-on-error m3-label-medium cursor-pointer"
                          >
                            Sim, excluir
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Submit Actions */}
              <div className="flex items-center gap-3 pt-1">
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
                  {isEditing ? <Check size={18} /> : <Plus size={18} />}
                  <span>
                    {isEditing ? 'Salvar alterações' : 'Adicionar horas'}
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
