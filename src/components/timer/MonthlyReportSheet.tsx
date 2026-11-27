import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Check,
  Copy,
  FileText,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useSheetPanelMotion } from '../../hooks/useMediaQuery';
import { useMonthlyDistinctStudiesCount } from '../../hooks/useTimeEntries';
import { splitFieldAndLdcMinutes } from '../../lib/categories';
import { formatMinutes, formatYearMonthLabel } from '../../lib/dateUtils';
import {
  backdropExitTransition,
  expressiveDefaultSpatial,
  expressiveFastSpatial,
  sheetExitTransition,
  standardFastEffects,
} from '../../lib/motion';
import type { TimeEntry } from '../../types/database';

interface MonthlyReportSheetProps {
  open: boolean;
  yearMonth: string;
  entries: TimeEntry[];
  onClose: () => void;
}

async function copyTextSafe(text: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy execCommand fallback (iOS Safari PWA)
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export function MonthlyReportSheet({
  open,
  yearMonth,
  entries,
  onClose,
}: MonthlyReportSheetProps) {
  const { data: autoStudiesCount = 0 } = useMonthlyDistinctStudiesCount(yearMonth);
  const [studiesCount, setStudiesCount] = useState(0);
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    setStudiesCount(autoStudiesCount);
    setCopied(false);
  }, [open, autoStudiesCount]);

  useEffect(() => {
    return () => {
      window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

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

  const { fieldMinutes, ldcMinutes, totalMinutes } = useMemo(
    () => splitFieldAndLdcMinutes(entries),
    [entries],
  );

  const monthLabel = formatYearMonthLabel(yearMonth);

  const reportText = useMemo(() => {
    const lines: string[] = [`Relatório — ${monthLabel}`];

    if (ldcMinutes > 0) {
      lines.push(`• Horas de campo: ${formatMinutes(fieldMinutes)}`);
      lines.push(`• Crédito LDC: ${formatMinutes(ldcMinutes)}`);
      lines.push(`• Total: ${formatMinutes(totalMinutes)}`);
    } else {
      lines.push(`• Horas: ${formatMinutes(totalMinutes)}`);
    }

    lines.push(`• Estudos bíblicos: ${studiesCount}`);
    return lines.join('\n');
  }, [monthLabel, fieldMinutes, ldcMinutes, totalMinutes, studiesCount]);

  const handleCopy = async () => {
    const ok = await copyTextSafe(reportText);
    if (ok) {
      setCopied(true);
      window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2500);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="monthly-report-sheet"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', transition: sheetExitTransition }}
          className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="monthly-report-sheet-title"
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
                    <FileText size={18} className="text-primary-text shrink-0" />
                    <h2
                      id="monthly-report-sheet-title"
                      className="m3-title-large text-on-surface truncate"
                    >
                      Fechamento do mês
                    </h2>
                  </div>
                  <p className="m3-body-small text-on-surface-variant mt-0.5">
                    {monthLabel}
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
              {/* Summary Metrics */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-surface-container p-3.5 border border-outline-variant/30">
                  <span className="m3-label-small text-on-surface-variant block">
                    Horas de campo
                  </span>
                  <span className="m3-title-large tabular-nums text-on-surface block mt-0.5">
                    {formatMinutes(fieldMinutes)}
                  </span>
                </div>

                {ldcMinutes > 0 ? (
                  <div className="rounded-2xl bg-success-container p-3.5 border border-success/30">
                    <span className="m3-label-small text-on-success-container block">
                      Crédito LDC
                    </span>
                    <span className="m3-title-large tabular-nums text-on-surface block mt-0.5">
                      {formatMinutes(ldcMinutes)}
                    </span>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-primary-container/55 p-3.5 border border-primary/20">
                    <span className="m3-label-small text-on-primary-container block">
                      Total geral
                    </span>
                    <span className="m3-title-large tabular-nums text-on-primary-container block mt-0.5">
                      {formatMinutes(totalMinutes)}
                    </span>
                  </div>
                )}
              </div>

              {ldcMinutes > 0 && (
                <div className="rounded-2xl bg-primary-container/55 px-4 py-3 border border-primary/20 flex items-center justify-between">
                  <span className="m3-label-large text-on-primary-container">
                    Total geral
                  </span>
                  <span className="m3-title-large tabular-nums text-on-primary-container">
                    {formatMinutes(totalMinutes)}
                  </span>
                </div>
              )}

              {/* Distinct Bible Studies Stepper */}
              <div className="rounded-2xl bg-surface-container p-4 border border-outline-variant/30 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="m3-label-large text-on-surface flex items-center gap-1.5">
                    <BookOpen size={15} className="text-tertiary shrink-0" />
                    Estudos bíblicos
                  </span>
                  <p className="m3-body-small text-on-surface-variant mt-0.5">
                    {autoStudiesCount > 0
                      ? `Detectados automaticamente: ${autoStudiesCount}`
                      : 'Ajuste se necessário antes de copiar'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    transition={expressiveFastSpatial}
                    onClick={() =>
                      setStudiesCount((prev) => Math.max(0, prev - 1))
                    }
                    disabled={studiesCount <= 0}
                    aria-label="Diminuir estudos"
                    className="h-9 w-9 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center hover:bg-surface-container-highest disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    <Minus size={16} />
                  </motion.button>

                  <span className="w-8 text-center m3-title-medium tabular-nums text-on-surface">
                    {studiesCount}
                  </span>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    transition={expressiveFastSpatial}
                    onClick={() =>
                      setStudiesCount((prev) => Math.min(99, prev + 1))
                    }
                    aria-label="Aumentar estudos"
                    className="h-9 w-9 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center hover:bg-surface-container-highest transition-colors cursor-pointer"
                  >
                    <Plus size={16} />
                  </motion.button>
                </div>
              </div>

              {/* Message Preview */}
              <div className="space-y-1.5">
                <span className="m3-label-medium text-on-surface-variant block">
                  Prévia pronta para WhatsApp
                </span>
                <pre className="rounded-2xl bg-surface-container-lowest border border-outline-variant/40 p-4 m3-body-medium text-on-surface whitespace-pre-wrap font-sans leading-relaxed select-all">
                  {reportText}
                </pre>
              </div>

              {/* Primary Copy Action */}
              <div className="pt-1 pb-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  transition={expressiveFastSpatial}
                  onClick={() => void handleCopy()}
                  className={`w-full h-13 px-6 rounded-full m3-title-medium flex items-center justify-center gap-2.5 shadow-sm transition-colors cursor-pointer ${
                    copied
                      ? 'bg-on-success-container text-success-container'
                      : 'bg-primary text-on-primary'
                  }`}
                >
                  {copied ? (
                    <>
                      <Check size={19} strokeWidth={2.5} />
                      <span>Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={18} />
                      <span>Copiar relatório</span>
                    </>
                  )}
                </motion.button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
