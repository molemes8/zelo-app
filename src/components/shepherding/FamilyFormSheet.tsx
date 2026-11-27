import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar, Check, Home, Lock, Users, X } from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useSheetPanelMotion } from '../../hooks/useMediaQuery';
import type { ShepherdFamilyFormInput } from '../../hooks/useShepherding';
import {
  backdropExitTransition,
  expressiveDefaultSpatial,
  expressiveFastSpatial,
  sheetExitTransition,
  standardFastEffects,
} from '../../lib/motion';
import type { ShepherdFamily, ShepherdPriority } from '../../types/database';

interface FamilyFormSheetProps {
  open: boolean;
  family: ShepherdFamily | null;
  onClose: () => void;
  onSave: (payload: ShepherdFamilyFormInput) => void;
}

const PRIORITY_OPTIONS: {
  value: ShepherdPriority;
  label: string;
  activeClass: string;
}[] = [
  {
    value: 'normal',
    label: 'Normal',
    activeClass: 'bg-secondary-container text-on-secondary-container',
  },
  {
    value: 'attention',
    label: 'Atenção',
    activeClass: 'bg-tertiary-container text-on-tertiary-container',
  },
  {
    value: 'urgent',
    label: 'Urgente',
    activeClass: 'bg-error-container text-on-error-container',
  },
];

export function FamilyFormSheet({
  open,
  family,
  onClose,
  onSave,
}: FamilyFormSheetProps) {
  const isEditing = Boolean(family);

  const [familyName, setFamilyName] = useState('');
  const [membersNames, setMembersNames] = useState('');
  const [priority, setPriority] = useState<ShepherdPriority>('normal');
  const [nextVisitDate, setNextVisitDate] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;

    if (family) {
      setFamilyName(family.family_name);
      setMembersNames(family.members_names ?? '');
      setPriority(family.priority);
      setNextVisitDate(family.next_visit_date ?? '');
      setNotes(family.notes ?? '');
    } else {
      setFamilyName('');
      setMembersNames('');
      setPriority('normal');
      setNextVisitDate('');
      setNotes('');
    }
  }, [open, family]);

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

  const isValid = familyName.trim().length > 0;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isValid) return;

    onSave({
      family_name: familyName.trim(),
      members_names: membersNames.trim(),
      priority,
      next_visit_date: nextVisitDate || null,
      notes: notes.trim(),
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="family-form-sheet"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, pointerEvents: 'none', transition: sheetExitTransition }}
          className="fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="family-form-sheet-title"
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
                    id="family-form-sheet-title"
                    className="m3-title-large text-on-surface"
                  >
                    {isEditing ? 'Editar família' : 'Nova família'}
                  </h2>
                  <p className="m3-body-small text-on-surface-variant mt-0.5">
                    {isEditing
                      ? 'Atualize os dados e a prioridade de acompanhamento'
                      : 'Adicione uma família ou publicador ao grupo de pastoreio'}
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

              {/* Nome da Família */}
              <label className="block space-y-1.5">
                <span className="m3-label-large text-on-surface-variant flex items-center gap-1.5">
                  <Home size={15} />
                  Nome da família *
                </span>
                <input
                  type="text"
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  placeholder="Ex: Família Oliveira"
                  required
                  maxLength={120}
                  className="w-full h-12 rounded-2xl bg-surface-container px-4 m3-body-large text-on-surface placeholder:text-on-surface-variant/60 border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
                />
              </label>

              {/* Integrantes */}
              <label className="block space-y-1.5">
                <span className="m3-label-large text-on-surface-variant flex items-center gap-1.5">
                  <Users size={15} />
                  Integrantes
                </span>
                <input
                  type="text"
                  value={membersNames}
                  onChange={(e) => setMembersNames(e.target.value)}
                  placeholder="Ex: Carlos, Ana e Lucas"
                  maxLength={200}
                  className="w-full h-12 rounded-2xl bg-surface-container px-4 m3-body-medium text-on-surface placeholder:text-on-surface-variant/60 border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
                />
              </label>

              {/* Prioridade */}
              <div className="space-y-1.5">
                <span className="m3-label-large text-on-surface-variant block">
                  Prioridade
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {PRIORITY_OPTIONS.map((opt) => {
                    const isSelected = priority === opt.value;
                    return (
                      <motion.button
                        key={opt.value}
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        transition={expressiveFastSpatial}
                        onClick={() => setPriority(opt.value)}
                        className={`h-10 rounded-full m3-label-large flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          isSelected
                            ? opt.activeClass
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

              {/* Próxima visita (opcional) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="m3-label-large text-on-surface-variant flex items-center gap-1.5">
                    <Calendar size={15} />
                    Próxima visita (opcional)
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

              {/* Anotações privadas */}
              <label className="block space-y-1.5">
                <span className="m3-label-large text-on-surface-variant flex items-center gap-1.5">
                  <Lock size={14} />
                  Anotações privadas
                </span>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Necessidades específicas, saúde, melhores horários..."
                  maxLength={800}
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
                    {isEditing ? 'Salvar alterações' : 'Cadastrar família'}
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
