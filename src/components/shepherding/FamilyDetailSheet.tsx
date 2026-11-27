import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  CalendarPlus,
  History,
  Lock,
  Pencil,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useSheetPanelMotion } from '../../hooks/useMediaQuery';
import { useShepherdVisits } from '../../hooks/useShepherding';
import { formatFriendlyDate } from '../../lib/dateUtils';
import {
  backdropExitTransition,
  expressiveDefaultSpatial,
  expressiveFastSpatial,
  sheetExitTransition,
  standardFastEffects,
} from '../../lib/motion';
import type {
  ShepherdFamily,
  ShepherdPriority,
  ShepherdVisit,
} from '../../types/database';

interface FamilyDetailSheetProps {
  family: ShepherdFamily | null;
  onClose: () => void;
  onEditFamily: (family: ShepherdFamily) => void;
  onDeleteFamily: (family: ShepherdFamily) => void;
  onRecordVisit: (family: ShepherdFamily) => void;
  onEditVisit: (visit: ShepherdVisit) => void;
  onDeleteVisit: (visit: ShepherdVisit) => void;
}

const PRIORITY_BADGES: Record<
  ShepherdPriority,
  { label: string; className: string }
> = {
  normal: {
    label: 'Normal',
    className: 'bg-surface-container-highest text-on-surface-variant',
  },
  attention: {
    label: 'Atenção',
    className: 'bg-tertiary-container text-on-tertiary-container',
  },
  urgent: {
    label: 'Urgente',
    className: 'bg-error-container text-on-error-container',
  },
};

export function FamilyDetailSheet({
  family,
  onClose,
  onEditFamily,
  onDeleteFamily,
  onRecordVisit,
  onEditVisit,
  onDeleteVisit,
}: FamilyDetailSheetProps) {
  const { data: visits = [], isLoading: isVisitsLoading } = useShepherdVisits(
    family?.id,
  );

  const [confirmingDeleteFamily, setConfirmingDeleteFamily] = useState(false);
  const [confirmingDeleteVisitId, setConfirmingDeleteVisitId] = useState<
    string | null
  >(null);

  useEffect(() => {
    setConfirmingDeleteFamily(false);
    setConfirmingDeleteVisitId(null);
  }, [family?.id]);

  useBodyScrollLock(Boolean(family));

  const panelMotion = useSheetPanelMotion();

  useEffect(() => {
    if (!family) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [family, onClose]);

  return (
    <AnimatePresence>
      {family && (
        <motion.div
          key="family-detail-sheet"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', transition: sheetExitTransition }}
          className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="family-detail-sheet-title"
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

          {/* Bottom Sheet: Fixed Header + Single Scrollable Body */}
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
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2
                      id="family-detail-sheet-title"
                      className="m3-title-large text-on-surface truncate"
                    >
                      {family.family_name}
                    </h2>
                    <span
                      className={`px-2.5 py-0.5 rounded-full m3-label-small ${PRIORITY_BADGES[family.priority].className}`}
                    >
                      {PRIORITY_BADGES[family.priority].label}
                    </span>
                  </div>

                  {family.members_names && (
                    <p className="m3-body-medium text-on-surface-variant flex items-center gap-1.5 mt-1">
                      <Users size={14} className="shrink-0 text-tertiary" />
                      <span className="truncate">{family.members_names}</span>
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
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 space-y-5">
              {/* Primary CTA: Registrar visita de pastoreio */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={expressiveFastSpatial}
                onClick={() => onRecordVisit(family)}
                className="w-full h-13 px-6 rounded-full bg-primary text-on-primary m3-title-medium flex items-center justify-center gap-2.5 shadow-sm cursor-pointer"
              >
                <CalendarPlus size={19} />
                <span>Registrar visita de pastoreio</span>
              </motion.button>

              {/* Edit & Delete Actions */}
              <div className="grid grid-cols-2 gap-2.5">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={expressiveFastSpatial}
                  onClick={() => onEditFamily(family)}
                  className="h-11 rounded-2xl bg-surface-container-high text-on-surface m3-label-large flex items-center justify-center gap-2 hover:bg-surface-container-highest transition-colors cursor-pointer"
                >
                  <Pencil size={16} />
                  <span>Editar</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={expressiveFastSpatial}
                  onClick={() => setConfirmingDeleteFamily(true)}
                  className="h-11 rounded-2xl bg-error-container/60 text-on-error-container m3-label-large flex items-center justify-center gap-2 hover:bg-error-container/85 transition-colors cursor-pointer"
                >
                  <Trash2 size={16} />
                  <span>Excluir</span>
                </motion.button>
              </div>

              {/* Delete Family Inline Confirmation */}
              <AnimatePresence>
                {confirmingDeleteFamily && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={expressiveFastSpatial}
                    className="rounded-2xl bg-error-container text-on-error-container p-3.5 flex items-center justify-between gap-3"
                  >
                    <span className="m3-label-large">
                      Excluir {family.family_name} e histórico?
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmingDeleteFamily(false)}
                        className="h-9 px-3.5 rounded-full bg-surface-container-lowest/85 text-on-surface m3-label-medium cursor-pointer"
                      >
                        Não
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFamily(family)}
                        className="h-9 px-4 rounded-full bg-error text-on-error m3-label-medium cursor-pointer"
                      >
                        Excluir
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Last Visit & Next Visit Card */}
              <div className="rounded-2xl bg-surface-container p-4 border border-outline-variant/30 grid grid-cols-2 gap-3">
                <div className="space-y-0.5">
                  <span className="m3-label-small text-on-surface-variant flex items-center gap-1">
                    <Calendar size={13} className="text-tertiary" />
                    Última visita
                  </span>
                  <p className="m3-title-small text-on-surface">
                    {family.last_visit_date
                      ? formatFriendlyDate(family.last_visit_date)
                      : 'Nunca visitada'}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <span className="m3-label-small text-on-surface-variant flex items-center gap-1">
                    <Calendar size={13} className="text-primary-text" />
                    Próxima visita
                  </span>
                  <p className="m3-title-small text-on-surface">
                    {family.next_visit_date
                      ? formatFriendlyDate(family.next_visit_date)
                      : 'Sem agendamento'}
                  </p>
                </div>
              </div>

              {/* Private Notes Block */}
              {family.notes && (
                <div className="rounded-2xl bg-surface-container-high/65 p-4 border border-outline-variant/30 space-y-1.5">
                  <div className="flex items-center gap-1.5 m3-label-medium text-on-surface-variant">
                    <Lock size={13} />
                    <span>Anotações privadas</span>
                  </div>
                  <p className="m3-body-medium text-on-surface whitespace-pre-line">
                    {family.notes}
                  </p>
                </div>
              )}

              {/* Timeline de Visitas */}
              <div className="space-y-3 pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <History size={17} className="text-primary-text" />
                    <h3 className="m3-title-medium text-on-surface">
                      Histórico de pastoreio
                    </h3>
                  </div>
                  <span className="m3-label-medium text-on-surface-variant tabular-nums">
                    {visits.length}{' '}
                    {visits.length === 1 ? 'visita' : 'visitas'}
                  </span>
                </div>

                {isVisitsLoading && visits.length === 0 ? (
                  <div className="space-y-2.5">
                    {[0, 1].map((idx) => (
                      <div
                        key={idx}
                        className="h-16 rounded-2xl bg-surface-container animate-pulse"
                      />
                    ))}
                  </div>
                ) : visits.length === 0 ? (
                  <div className="rounded-2xl bg-surface-container px-4 py-6 text-center space-y-1">
                    <p className="m3-title-small text-on-surface">
                      Nenhuma visita registrada ainda
                    </p>
                    <p className="m3-body-small text-on-surface-variant">
                      Toque em “Registrar visita de pastoreio” acima para
                      começar o histórico.
                    </p>
                  </div>
                ) : (
                  <div className="relative pl-5 space-y-3 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-0.5 before:bg-outline-variant/50">
                    {visits.map((visit) => {
                      const isConfirmingVisit =
                        confirmingDeleteVisitId === visit.id;
                      const isPendingSync = visit.id.startsWith('temp-');

                      return (
                        <div key={visit.id} className="relative">
                          <span className="absolute -left-5 top-3.5 h-3.5 w-3.5 rounded-full bg-tertiary ring-4 ring-surface-container-low" />

                          <div className="rounded-2xl bg-surface-container border border-outline-variant/30 p-3.5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap min-w-0">
                                <span className="m3-label-large text-on-surface">
                                  {formatFriendlyDate(visit.visit_date)}
                                </span>
                                {visit.companion && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container m3-label-small">
                                    <UserCheck size={11} />
                                    {visit.companion}
                                  </span>
                                )}
                              </div>

                              {!isPendingSync && (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => onEditVisit(visit)}
                                    aria-label="Editar visita"
                                    className="h-8 w-8 rounded-full text-on-surface-variant hover:bg-surface-container-high flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Pencil size={14} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmingDeleteVisitId(
                                        isConfirmingVisit ? null : visit.id,
                                      )
                                    }
                                    aria-label="Excluir visita"
                                    className="h-8 w-8 rounded-full text-on-surface-variant hover:bg-error-container hover:text-on-error-container flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </div>
                              )}
                            </div>

                            {visit.summary ? (
                              <p className="m3-body-medium text-on-surface-variant whitespace-pre-line">
                                {visit.summary}
                              </p>
                            ) : (
                              <p className="m3-body-small text-on-surface-variant/70 italic">
                                Sem anotações registradas
                              </p>
                            )}

                            {isConfirmingVisit && (
                              <div className="rounded-xl bg-error-container text-on-error-container p-2.5 flex items-center justify-between gap-2">
                                <span className="m3-label-medium">
                                  Excluir esta visita?
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmingDeleteVisitId(null)
                                    }
                                    className="h-8 px-3 rounded-full bg-surface-container-lowest/85 text-on-surface m3-label-small cursor-pointer"
                                  >
                                    Não
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmingDeleteVisitId(null);
                                      onDeleteVisit(visit);
                                    }}
                                    className="h-8 px-3 rounded-full bg-error text-on-error m3-label-small cursor-pointer"
                                  >
                                    Excluir
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
