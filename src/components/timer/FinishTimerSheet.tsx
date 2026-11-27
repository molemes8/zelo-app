import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar, Check, Clock, Minus, Plus, X } from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useSheetPanelMotion } from '../../hooks/useMediaQuery';
import { TIME_ENTRY_CATEGORIES } from '../../lib/categories';
import {
  formatDurationMs,
  formatMinutes,
  getLocalDateString,
} from '../../lib/dateUtils';
import {
  backdropExitTransition,
  expressiveDefaultSpatial,
  expressiveFastSpatial,
  sheetExitTransition,
  standardFastEffects,
} from '../../lib/motion';
import type { TimeEntryCategory } from '../../types/database';

export interface FinishTimerConfirmPayload {
  entry_date: string;
  duration_minutes: number;
  category: TimeEntryCategory;
  notes: string;
}

interface FinishTimerSheetProps {
  open: boolean;
  elapsedMs: number;
  onClose: () => void;
  onConfirm: (payload: FinishTimerConfirmPayload) => void;
}

export function FinishTimerSheet({
  open,
  elapsedMs,
  onClose,
  onConfirm,
}: FinishTimerSheetProps) {
  const [hoursStr, setHoursStr] = useState('0');
  const [minutesStr, setMinutesStr] = useState('1');
  const [entryDate, setEntryDate] = useState(() => getLocalDateString());
  const [category, setCategory] = useState<TimeEntryCategory>('convencional');
  const [notes, setNotes] = useState('');
  const [capturedMs, setCapturedMs] = useState(elapsedMs);
  const latestElapsedRef = useRef(elapsedMs);
  latestElapsedRef.current = elapsedMs;

  useEffect(() => {
    if (!open) return;

    const snapshotMs = latestElapsedRef.current;
    const initialMinutes = Math.max(1, Math.round(snapshotMs / 60000));
    setCapturedMs(snapshotMs);
    setHoursStr(String(Math.floor(initialMinutes / 60)));
    setMinutesStr(String(initialMinutes % 60));
    setEntryDate(getLocalDateString());
    setCategory('convencional');
    setNotes('');
  }, [open]);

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

  const adjustTotalMinutes = (delta: number) => {
    const nextTotal = Math.max(1, totalMinutes + delta);
    setHoursStr(String(Math.floor(nextTotal / 60)));
    setMinutesStr(String(nextTotal % 60));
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
      const carryHours = parsedHours + Math.floor(val / 60);
      setHoursStr(String(Math.min(99, carryHours)));
      setMinutesStr(String(val % 60));
    } else {
      setMinutesStr(String(val));
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isValid) return;
    onConfirm({
      entry_date: entryDate,
      duration_minutes: Math.max(1, totalMinutes),
      category,
      notes: notes.trim(),
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="finish-timer-sheet"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', transition: sheetExitTransition }}
          className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="finish-timer-sheet-title"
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
                  <h2
                    id="finish-timer-sheet-title"
                    className="m3-title-large text-on-surface"
                  >
                    Salvar cronômetro
                  </h2>
                  <p className="m3-body-small text-on-surface-variant mt-0.5">
                    Confira ou ajuste o tempo antes de registrar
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

              {/* Captured time pill */}
              <div className="rounded-2xl bg-tertiary-container/60 text-on-tertiary-container px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Clock size={18} className="shrink-0" />
                  <span className="m3-label-large">Tempo capturado</span>
                </div>
                <span className="m3-title-medium tabular-nums">
                  {formatDurationMs(capturedMs)}
                </span>
              </div>

              {/* Adjustable Duration */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="m3-label-large text-on-surface-variant">
                    Duração a registrar
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container m3-label-medium tabular-nums">
                    {totalMinutes >= 1 ? formatMinutes(totalMinutes) : 'Mín. 1min'}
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

                {/* Fine adjustment chips */}
                <div className="flex items-center justify-between gap-2">
                  {[
                    { label: '-5m', delta: -5 },
                    { label: '-1m', delta: -1 },
                    { label: '+1m', delta: 1 },
                    { label: '+5m', delta: 5 },
                  ].map((item) => (
                    <motion.button
                      key={item.label}
                      type="button"
                      whileTap={{ scale: 0.93 }}
                      transition={expressiveFastSpatial}
                      onClick={() => adjustTotalMinutes(item.delta)}
                      disabled={item.delta < 0 && totalMinutes <= 1}
                      className="flex-1 h-9 rounded-full bg-surface-container-high text-on-surface m3-label-medium tabular-nums flex items-center justify-center gap-1 hover:bg-surface-container-highest disabled:opacity-40 transition-colors cursor-pointer"
                    >
                      {item.delta < 0 ? <Minus size={13} /> : <Plus size={13} />}
                      <span>{Math.abs(item.delta)}m</span>
                    </motion.button>
                  ))}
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
                  placeholder="Ex: Campo de manhã, revisitas..."
                  maxLength={300}
                  className="w-full rounded-2xl bg-surface-container px-4 py-3 m3-body-medium text-on-surface placeholder:text-on-surface-variant/60 border border-outline-variant/40 focus:border-primary focus:outline-none resize-none transition-colors"
                />
              </label>

              {/* Actions */}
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
                  <Check size={18} />
                  <span>Salvar registro</span>
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
