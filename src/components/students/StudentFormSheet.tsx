import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Calendar,
  Check,
  MapPin,
  Phone,
  User,
  X,
} from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useSheetPanelMotion } from '../../hooks/useMediaQuery';
import type { StudentFormInput } from '../../hooks/useStudents';
import {
  backdropExitTransition,
  expressiveDefaultSpatial,
  expressiveFastSpatial,
  sheetExitTransition,
  standardFastEffects,
} from '../../lib/motion';
import type { Student, StudentStatus } from '../../types/database';

interface StudentFormSheetProps {
  open: boolean;
  student: Student | null;
  onClose: () => void;
  onSave: (payload: StudentFormInput) => void;
}

const STATUS_OPTIONS: { value: StudentStatus; label: string }[] = [
  { value: 'active', label: 'Ativo' },
  { value: 'paused', label: 'Pausado' },
  { value: 'archived', label: 'Arquivado' },
];

export function StudentFormSheet({
  open,
  student,
  onClose,
  onSave,
}: StudentFormSheetProps) {
  const isEditing = Boolean(student);

  const [name, setName] = useState('');
  const [publication, setPublication] = useState('');
  const [currentLesson, setCurrentLesson] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [nextVisitDate, setNextVisitDate] = useState('');
  const [status, setStatus] = useState<StudentStatus>('active');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;

    if (student) {
      setName(student.name);
      setPublication(student.publication ?? '');
      setCurrentLesson(student.current_lesson ?? '');
      setPhone(student.phone ?? '');
      setAddress(student.address ?? '');
      setNextVisitDate(student.next_visit_date ?? '');
      setStatus(student.status);
      setNotes(student.notes ?? '');
    } else {
      setName('');
      setPublication('Seja Feliz Para Sempre!');
      setCurrentLesson('');
      setPhone('');
      setAddress('');
      setNextVisitDate('');
      setStatus('active');
      setNotes('');
    }
  }, [open, student]);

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

  const isValid = name.trim().length > 0;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isValid) return;

    onSave({
      name: name.trim(),
      publication: publication.trim(),
      current_lesson: currentLesson.trim(),
      phone: phone.trim(),
      address: address.trim(),
      next_visit_date: nextVisitDate || null,
      status,
      notes: notes.trim(),
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="student-form-sheet"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', transition: sheetExitTransition }}
          className="fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-form-sheet-title"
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

            <form onSubmit={handleSubmit} className="px-5 pt-2 pb-6 space-y-4">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2
                    id="student-form-sheet-title"
                    className="m3-title-large text-on-surface"
                  >
                    {isEditing ? 'Editar estudante' : 'Novo estudante'}
                  </h2>
                  <p className="m3-body-small text-on-surface-variant mt-0.5">
                    {isEditing
                      ? 'Atualize os dados e o progresso do estudo'
                      : 'Cadastre um estudante para acompanhar visitas e lições'}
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

              {/* Nome */}
              <label className="block space-y-1.5">
                <span className="m3-label-large text-on-surface-variant flex items-center gap-1.5">
                  <User size={15} />
                  Nome *
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: João Silva"
                  required
                  maxLength={120}
                  className="w-full h-12 rounded-2xl bg-surface-container px-4 m3-body-large text-on-surface placeholder:text-on-surface-variant/60 border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
                />
              </label>

              {/* Publicação & Lição */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="m3-label-large text-on-surface-variant flex items-center gap-1.5">
                    <BookOpen size={15} />
                    Publicação / Livro
                  </span>
                  <input
                    type="text"
                    value={publication}
                    onChange={(e) => setPublication(e.target.value)}
                    placeholder="Seja Feliz Para Sempre!"
                    maxLength={120}
                    className="w-full h-12 rounded-2xl bg-surface-container px-4 m3-body-medium text-on-surface placeholder:text-on-surface-variant/60 border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="m3-label-large text-on-surface-variant">
                    Lição / Capítulo atual
                  </span>
                  <input
                    type="text"
                    value={currentLesson}
                    onChange={(e) => setCurrentLesson(e.target.value)}
                    placeholder="Ex: Lição 12"
                    maxLength={80}
                    className="w-full h-12 rounded-2xl bg-surface-container px-4 m3-body-medium text-on-surface placeholder:text-on-surface-variant/60 border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
                  />
                </label>
              </div>

              {/* Telefone & Próxima visita */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="m3-label-large text-on-surface-variant flex items-center gap-1.5">
                    <Phone size={15} />
                    Telefone
                  </span>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(00) 90000-0000"
                    maxLength={30}
                    className="w-full h-12 rounded-2xl bg-surface-container px-4 m3-body-medium tabular-nums text-on-surface placeholder:text-on-surface-variant/60 border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
                  />
                </label>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="m3-label-large text-on-surface-variant flex items-center gap-1.5">
                      <Calendar size={15} />
                      Próxima visita
                    </span>
                    {nextVisitDate && (
                      <button
                        type="button"
                        onClick={() => setNextVisitDate('')}
                        className="m3-label-small text-primary-text cursor-pointer"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  <input
                    type="date"
                    value={nextVisitDate}
                    onChange={(e) => setNextVisitDate(e.target.value)}
                    className="w-full h-12 rounded-2xl bg-surface-container px-4 m3-body-medium tabular-nums text-on-surface border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {/* Endereço */}
              <label className="block space-y-1.5">
                <span className="m3-label-large text-on-surface-variant flex items-center gap-1.5">
                  <MapPin size={15} />
                  Endereço
                </span>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Rua, número, referência..."
                  maxLength={180}
                  className="w-full h-12 rounded-2xl bg-surface-container px-4 m3-body-medium text-on-surface placeholder:text-on-surface-variant/60 border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
                />
              </label>

              {/* Status */}
              <div className="space-y-1.5">
                <span className="m3-label-large text-on-surface-variant block">
                  Status
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {STATUS_OPTIONS.map((opt) => {
                    const isSelected = status === opt.value;
                    return (
                      <motion.button
                        key={opt.value}
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        transition={expressiveFastSpatial}
                        onClick={() => setStatus(opt.value)}
                        className={`h-10 rounded-full m3-label-large flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-secondary-container text-on-secondary-container'
                            : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest'
                        }`}
                      >
                        {isSelected && <Check size={14} strokeWidth={2.5} />}
                        <span>{opt.label}</span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Observações */}
              <label className="block space-y-1.5">
                <span className="m3-label-large text-on-surface-variant">
                  Observações
                </span>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Melhor horário, preferências, família..."
                  maxLength={500}
                  className="w-full rounded-2xl bg-surface-container px-4 py-3 m3-body-medium text-on-surface placeholder:text-on-surface-variant/60 border border-outline-variant/40 focus:border-primary focus:outline-none resize-none transition-colors"
                />
              </label>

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
                    {isEditing ? 'Salvar alterações' : 'Cadastrar estudante'}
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
