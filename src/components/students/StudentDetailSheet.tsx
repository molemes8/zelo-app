import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Calendar,
  CalendarPlus,
  History,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Trash2,
  X,
} from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useSheetPanelMotion } from '../../hooks/useMediaQuery';
import { useStudentVisits } from '../../hooks/useStudents';
import { formatFriendlyDate } from '../../lib/dateUtils';
import {
  backdropExitTransition,
  expressiveDefaultSpatial,
  expressiveFastSpatial,
  sheetExitTransition,
  standardFastEffects,
} from '../../lib/motion';
import type { Student, StudentStatus, StudentVisit } from '../../types/database';

interface StudentDetailSheetProps {
  student: Student | null;
  onClose: () => void;
  onEditStudent: (student: Student) => void;
  onDeleteStudent: (student: Student) => void;
  onRecordVisit: (student: Student) => void;
  onEditVisit: (visit: StudentVisit) => void;
  onDeleteVisit: (visit: StudentVisit) => void;
}

const STATUS_LABELS: Record<StudentStatus, string> = {
  active: 'Ativo',
  paused: 'Pausado',
  archived: 'Arquivado',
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

export function StudentDetailSheet({
  student,
  onClose,
  onEditStudent,
  onDeleteStudent,
  onRecordVisit,
  onEditVisit,
  onDeleteVisit,
}: StudentDetailSheetProps) {
  const { data: visits = [], isLoading: isVisitsLoading } = useStudentVisits(
    student?.id,
  );

  const [confirmingDeleteStudent, setConfirmingDeleteStudent] = useState(false);
  const [confirmingDeleteVisitId, setConfirmingDeleteVisitId] = useState<
    string | null
  >(null);

  useEffect(() => {
    setConfirmingDeleteStudent(false);
    setConfirmingDeleteVisitId(null);
  }, [student?.id]);

  useBodyScrollLock(Boolean(student));

  const panelMotion = useSheetPanelMotion();

  useEffect(() => {
    if (!student) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [student, onClose]);

  const whatsappUrl = student?.phone ? buildWhatsAppUrl(student.phone) : null;
  const telUrl = student?.phone ? buildTelUrl(student.phone) : null;

  return (
    <AnimatePresence>
      {student && (
        <motion.div
          key="student-detail-sheet"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', transition: sheetExitTransition }}
          className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-detail-sheet-title"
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
                      id="student-detail-sheet-title"
                      className="m3-title-large text-on-surface truncate"
                    >
                      {student.name}
                    </h2>
                    <span
                      className={`px-2.5 py-0.5 rounded-full m3-label-small ${
                        student.status === 'active'
                          ? 'bg-primary-container text-on-primary-container'
                          : student.status === 'paused'
                            ? 'bg-secondary-container text-on-secondary-container'
                            : 'bg-surface-container-highest text-on-surface-variant'
                      }`}
                    >
                      {STATUS_LABELS[student.status]}
                    </span>
                  </div>

                  {(student.publication || student.current_lesson) && (
                    <p className="m3-body-medium text-on-surface-variant flex items-center gap-1.5 mt-1">
                      <BookOpen size={14} className="shrink-0 text-tertiary" />
                      <span className="truncate">
                        {[student.publication, student.current_lesson]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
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
              {/* Primary CTA: Registrar visita */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={expressiveFastSpatial}
                onClick={() => onRecordVisit(student)}
                className="w-full h-13 px-6 rounded-full bg-primary text-on-primary m3-title-medium flex items-center justify-center gap-2.5 shadow-sm cursor-pointer"
              >
                <CalendarPlus size={19} />
                <span>Registrar visita</span>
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
                  onClick={() => onEditStudent(student)}
                  className="h-11 rounded-2xl bg-surface-container-high text-on-surface m3-label-medium flex flex-col items-center justify-center gap-0.5 hover:bg-surface-container-highest transition-colors cursor-pointer"
                >
                  <Pencil size={16} />
                  <span>Editar</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={expressiveFastSpatial}
                  onClick={() => setConfirmingDeleteStudent(true)}
                  className="h-11 rounded-2xl bg-error-container/60 text-on-error-container m3-label-medium flex flex-col items-center justify-center gap-0.5 hover:bg-error-container/85 transition-colors cursor-pointer"
                >
                  <Trash2 size={16} />
                  <span>Excluir</span>
                </motion.button>
              </div>

              {/* Delete Student Inline Confirmation */}
              <AnimatePresence>
                {confirmingDeleteStudent && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={expressiveFastSpatial}
                    className="rounded-2xl bg-error-container text-on-error-container p-3.5 flex items-center justify-between gap-3"
                  >
                    <span className="m3-label-large">
                      Excluir {student.name} e todo o histórico?
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmingDeleteStudent(false)}
                        className="h-9 px-3.5 rounded-full bg-surface-container-lowest/85 text-on-surface m3-label-medium cursor-pointer"
                      >
                        Não
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStudent(student)}
                        className="h-9 px-4 rounded-full bg-error text-on-error m3-label-medium cursor-pointer"
                      >
                        Excluir
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Student Details Card */}
              {(student.next_visit_date ||
                student.last_visit_date ||
                student.address ||
                student.notes) && (
                <div className="rounded-2xl bg-surface-container p-4 border border-outline-variant/30 space-y-2.5">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-1.5 m3-body-small text-on-surface-variant">
                      <Calendar size={14} className="text-primary-text" />
                      <span>
                        Próxima visita:{' '}
                        <strong className="text-on-surface font-medium">
                          {student.next_visit_date
                            ? formatFriendlyDate(student.next_visit_date)
                            : 'Sem data'}
                        </strong>
                      </span>
                    </div>

                    {student.last_visit_date && (
                      <span className="m3-body-small text-on-surface-variant">
                        Última: {formatFriendlyDate(student.last_visit_date)}
                      </span>
                    )}
                  </div>

                  {student.address && (
                    <p className="m3-body-small text-on-surface-variant flex items-start gap-1.5">
                      <MapPin size={14} className="shrink-0 mt-0.5" />
                      <span>{student.address}</span>
                    </p>
                  )}

                  {student.notes && (
                    <p className="m3-body-small text-on-surface-variant pt-1 border-t border-outline-variant/25">
                      {student.notes}
                    </p>
                  )}
                </div>
              )}

              {/* Timeline de Progresso */}
              <div className="space-y-3 pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <History size={17} className="text-primary-text" />
                    <h3 className="m3-title-medium text-on-surface">
                      Timeline de progresso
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
                      Toque em “Registrar visita” acima para iniciar o histórico.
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
                          {/* Timeline dot */}
                          <span className="absolute -left-5 top-3.5 h-3.5 w-3.5 rounded-full bg-primary ring-4 ring-surface-container-low" />

                          <div className="rounded-2xl bg-surface-container border border-outline-variant/30 p-3.5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="m3-label-large text-on-surface">
                                {formatFriendlyDate(visit.visit_date)}
                              </span>

                              {!isPendingSync && (
                                <div className="flex items-center gap-1">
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
                                Sem resumo registrado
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
