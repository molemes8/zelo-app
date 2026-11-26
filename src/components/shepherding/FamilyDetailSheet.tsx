import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  CalendarPlus,
  History,
  Lock,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useShepherdVisits } from '../../hooks/useShepherding';
import { formatFriendlyDate } from '../../lib/dateUtils';
import {
  expressiveDefaultSpatial,
  expressiveFastSpatial,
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

function buildWhatsAppUrl(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return null;
  const withCountry =
    digits.startsWith('55') && digits.length >= 12 ? digits : `55${digits}`;
  return `https://wa.me/${withCountry}`;
}

function buildTelUrl(phone: string): string | null {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (!cleaned) return null;
  return `tel:${cleaned}`;
}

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

  useEffect(() => {
    if (!family) return;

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
  }, [family, onClose]);

  const whatsappUrl = family?.phone ? buildWhatsAppUrl(family.phone) : null;
  const telUrl = family?.phone ? buildTelUrl(family.phone) : null;

  return (
    <AnimatePresence>
      {family && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="family-detail-sheet-title"
        >
          {/* Scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={standardFastEffects}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          {/* Bottom Sheet: Fixed Header + Single Scrollable Body */}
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
            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5">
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

              {/* Quick Actions Row */}
              <div className="grid grid-cols-4 gap-2">
                {whatsappUrl ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-11 rounded-2xl bg-tertiary-container/70 text-on-tertiary-container m3-label-medium flex flex-col items-center justify-center gap-0.5 hover:brightness-95 transition-all"
                  >
                    <MessageCircle size={16} />
                    <span>WhatsApp</span>
                  </a>
                ) : (
                  <div className="h-11 rounded-2xl bg-surface-container text-on-surface-variant/45 m3-label-medium flex flex-col items-center justify-center gap-0.5 select-none">
                    <MessageCircle size={16} />
                    <span>WhatsApp</span>
                  </div>
                )}

                {telUrl ? (
                  <a
                    href={telUrl}
                    className="h-11 rounded-2xl bg-secondary-container text-on-secondary-container m3-label-medium flex flex-col items-center justify-center gap-0.5 hover:brightness-95 transition-all"
                  >
                    <Phone size={16} />
                    <span>Ligar</span>
                  </a>
                ) : (
                  <div className="h-11 rounded-2xl bg-surface-container text-on-surface-variant/45 m3-label-medium flex flex-col items-center justify-center gap-0.5 select-none">
                    <Phone size={16} />
                    <span>Ligar</span>
                  </div>
                )}

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={expressiveFastSpatial}
                  onClick={() => onEditFamily(family)}
                  className="h-11 rounded-2xl bg-surface-container-high text-on-surface m3-label-medium flex flex-col items-center justify-center gap-0.5 hover:bg-surface-container-highest transition-colors cursor-pointer"
                >
                  <Pencil size={16} />
                  <span>Editar</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={expressiveFastSpatial}
                  onClick={() => setConfirmingDeleteFamily(true)}
                  className="h-11 rounded-2xl bg-error-container/60 text-on-error-container m3-label-medium flex flex-col items-center justify-center gap-0.5 hover:bg-error-container/85 transition-colors cursor-pointer"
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

              {/* Dates & Address Card */}
              {(family.next_visit_date ||
                family.last_visit_date ||
                family.address) && (
                <div className="rounded-2xl bg-surface-container p-4 border border-outline-variant/30 space-y-2.5">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-1.5 m3-body-small text-on-surface-variant">
                      <Calendar size={14} className="text-primary" />
                      <span>
                        Próxima visita:{' '}
                        <strong className="text-on-surface font-medium">
                          {family.next_visit_date
                            ? formatFriendlyDate(family.next_visit_date)
                            : 'Sem agendamento'}
                        </strong>
                      </span>
                    </div>

                    {family.last_visit_date && (
                      <span className="m3-body-small text-on-surface-variant">
                        Última: {formatFriendlyDate(family.last_visit_date)}
                      </span>
                    )}
                  </div>

                  {family.address && (
                    <p className="m3-body-small text-on-surface-variant flex items-start gap-1.5">
                      <MapPin size={14} className="shrink-0 mt-0.5" />
                      <span>{family.address}</span>
                    </p>
                  )}
                </div>
              )}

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
                    <History size={17} className="text-primary" />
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
        </div>
      )}
    </AnimatePresence>
  );
}
