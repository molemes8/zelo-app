import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Check,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  RecordVisitSheet,
  type RecordVisitConfirmPayload,
} from '../components/students/RecordVisitSheet';
import { StudentDetailSheet } from '../components/students/StudentDetailSheet';
import { StudentFormSheet } from '../components/students/StudentFormSheet';
import {
  useStudentMutations,
  useStudents,
  useStudentVisitMutations,
  type StudentFormInput,
} from '../hooks/useStudents';
import {
  formatFriendlyDate,
  getDaysDiffLocal,
  getLocalDateString,
} from '../lib/dateUtils';
import {
  expressiveDefaultSpatial,
  expressiveFastSpatial,
} from '../lib/motion';
import type { Student, StudentVisit } from '../types/database';

type FilterMode = 'active' | 'paused' | 'all';

const FILTER_CHIPS: { value: FilterMode; label: string }[] = [
  { value: 'active', label: 'Ativos' },
  { value: 'paused', label: 'Pausados' },
  { value: 'all', label: 'Todos' },
];

interface SnackbarState {
  message: string;
  tone: 'default' | 'error';
}

function getReturnBadge(
  nextVisitDate: string | null,
  todayStr: string,
): { label: string; className: string } | null {
  if (!nextVisitDate) return null;

  const diffDays = getDaysDiffLocal(todayStr, nextVisitDate);

  if (diffDays < 0) {
    return {
      label: diffDays === -1 ? 'Atrasada (1d)' : `Atrasada (${Math.abs(diffDays)}d)`,
      className: 'bg-error-container text-on-error-container',
    };
  }
  if (diffDays === 0) {
    return {
      label: 'Hoje',
      className: 'bg-tertiary-container text-on-tertiary-container',
    };
  }
  if (diffDays === 1) {
    return {
      label: 'Amanhã',
      className: 'bg-secondary-container text-on-secondary-container',
    };
  }
  return {
    label: `Em ${diffDays} dias`,
    className: 'bg-surface-container-highest text-on-surface-variant',
  };
}

export function StudentsPage() {
  const todayStr = getLocalDateString();
  const { data: students = [], isLoading } = useStudents();
  const { createStudent, updateStudent, deleteStudent } = useStudentMutations();
  const { recordVisit, updateVisit, deleteVisit } = useStudentVisitMutations();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('active');

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    null,
  );
  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);

  const [visitSheetOpen, setVisitSheetOpen] = useState(false);
  const [editingVisit, setEditingVisit] = useState<StudentVisit | null>(null);

  const [snackbar, setSnackbar] = useState<SnackbarState | null>(null);
  const snackbarTimerRef = useRef<number | undefined>(undefined);

  const showSnackbar = (
    message: string,
    tone: SnackbarState['tone'] = 'default',
  ) => {
    window.clearTimeout(snackbarTimerRef.current);
    setSnackbar({ message, tone });
    snackbarTimerRef.current = window.setTimeout(() => {
      setSnackbar(null);
    }, 3500);
  };

  useEffect(() => {
    return () => {
      window.clearTimeout(snackbarTimerRef.current);
    };
  }, []);

  // Keep detail sheet reactive when student data updates optimistically
  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? null,
    [students, selectedStudentId],
  );

  const filteredAndSortedStudents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = students.filter((student) => {
      if (filterMode === 'active' && student.status !== 'active') return false;
      if (filterMode === 'paused' && student.status !== 'paused') return false;

      if (!query) return true;
      return (
        student.name.toLowerCase().includes(query) ||
        student.publication.toLowerCase().includes(query) ||
        student.address.toLowerCase().includes(query)
      );
    });

    return [...filtered].sort((a, b) => {
      const aDate = a.next_visit_date;
      const bDate = b.next_visit_date;

      if (aDate && bDate) {
        if (aDate !== bDate) {
          return aDate.localeCompare(bDate);
        }
        return a.name.localeCompare(b.name, 'pt-BR');
      }
      if (aDate && !bDate) return -1;
      if (!aDate && bDate) return 1;
      return a.name.localeCompare(b.name, 'pt-BR');
    });
  }, [students, searchQuery, filterMode]);

  const handleOpenNewStudent = () => {
    setEditingStudent(null);
    setFormSheetOpen(true);
  };

  const handleOpenEditStudent = (student: Student) => {
    setEditingStudent(student);
    setFormSheetOpen(true);
  };

  const handleSaveStudent = (payload: StudentFormInput) => {
    setFormSheetOpen(false);

    if (editingStudent) {
      updateStudent.mutate(
        { id: editingStudent.id, ...payload },
        {
          onSuccess: () => {
            showSnackbar('Estudante atualizado!');
          },
          onError: () => {
            showSnackbar('Não foi possível atualizar o estudante.', 'error');
          },
        },
      );
    } else {
      createStudent.mutate(payload, {
        onSuccess: () => {
          showSnackbar('Estudante cadastrado!');
        },
        onError: () => {
          showSnackbar('Não foi possível cadastrar o estudante.', 'error');
        },
      });
    }

    setEditingStudent(null);
  };

  const handleDeleteStudent = (student: Student) => {
    setSelectedStudentId(null);
    deleteStudent.mutate(student.id, {
      onSuccess: () => {
        showSnackbar('Estudante removido.');
      },
      onError: () => {
        showSnackbar('Não foi possível excluir o estudante.', 'error');
      },
    });
  };

  const handleOpenRecordVisit = () => {
    setEditingVisit(null);
    setVisitSheetOpen(true);
  };

  const handleOpenEditVisit = (visit: StudentVisit) => {
    setEditingVisit(visit);
    setVisitSheetOpen(true);
  };

  const handleConfirmVisit = (payload: RecordVisitConfirmPayload) => {
    if (!selectedStudent) return;
    setVisitSheetOpen(false);

    if (editingVisit) {
      updateVisit.mutate(
        {
          id: editingVisit.id,
          studentId: selectedStudent.id,
          visit_date: payload.visit_date,
          summary: payload.summary,
        },
        {
          onSuccess: () => {
            showSnackbar('Visita atualizada!');
          },
          onError: () => {
            showSnackbar('Não foi possível atualizar a visita.', 'error');
          },
        },
      );
    } else {
      recordVisit.mutate(
        {
          studentId: selectedStudent.id,
          visit_date: payload.visit_date,
          summary: payload.summary,
          next_visit_date: payload.next_visit_date,
          current_lesson: payload.current_lesson,
        },
        {
          onSuccess: () => {
            showSnackbar('Visita registrada!');
          },
          onError: () => {
            showSnackbar('Não foi possível registrar a visita.', 'error');
          },
        },
      );
    }

    setEditingVisit(null);
  };

  const handleDeleteVisit = (visit: StudentVisit) => {
    deleteVisit.mutate(
      { id: visit.id, studentId: visit.student_id },
      {
        onSuccess: () => {
          showSnackbar('Visita removida.');
        },
        onError: () => {
          showSnackbar('Não foi possível excluir a visita.', 'error');
        },
      },
    );
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={expressiveDefaultSpatial}
        className="space-y-4"
      >
        {/* Page Header */}
        <header className="flex items-center justify-between gap-3 px-1">
          <h1 className="m3-headline-small text-on-surface">Estudantes</h1>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            transition={expressiveFastSpatial}
            onClick={handleOpenNewStudent}
            className="h-10 px-4 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Plus size={18} strokeWidth={2.5} />
            <span>Novo</span>
          </motion.button>
        </header>

        {/* Search Pill + Filter Chips */}
        <section aria-label="Busca e filtros" className="space-y-3">
          <div className="relative flex items-center">
            <Search
              size={18}
              className="absolute left-4 text-on-surface-variant pointer-events-none"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nome, livro ou endereço..."
              aria-label="Buscar estudantes"
              className="w-full h-12 rounded-full bg-surface-container-low pl-11 pr-10 m3-body-medium text-on-surface placeholder:text-on-surface-variant/65 border border-outline-variant/40 focus:border-primary focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
                className="absolute right-2.5 h-8 w-8 rounded-full text-on-surface-variant hover:bg-surface-container-high flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 overflow-x-auto">
              {FILTER_CHIPS.map((chip) => {
                const isSelected = filterMode === chip.value;
                return (
                  <motion.button
                    key={chip.value}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    transition={expressiveFastSpatial}
                    onClick={() => setFilterMode(chip.value)}
                    className={`h-9 px-4 rounded-full m3-label-large inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                      isSelected
                        ? 'bg-secondary-container text-on-secondary-container'
                        : 'bg-surface-container-low text-on-surface-variant border border-outline-variant/40 hover:bg-surface-container'
                    }`}
                  >
                    {isSelected && <Check size={14} strokeWidth={2.5} />}
                    <span>{chip.label}</span>
                  </motion.button>
                );
              })}
            </div>

            <span className="m3-label-medium text-on-surface-variant tabular-nums shrink-0">
              {filteredAndSortedStudents.length}
            </span>
          </div>
        </section>

        {/* Students List */}
        <section aria-label="Lista de estudantes" className="space-y-3">
          {isLoading && students.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-3.5">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={`h-24 rounded-[24px] bg-surface-container-low border border-outline-variant/30 animate-pulse ${
                    idx === 3 ? 'hidden md:block' : ''
                  }`}
                />
              ))}
            </div>
          ) : students.length === 0 ? (
            <div className="rounded-[28px] bg-surface-container-low border border-outline-variant/40 px-6 py-10 text-center space-y-3">
              <div className="h-12 w-12 rounded-2xl bg-secondary-container text-on-secondary-container flex items-center justify-center mx-auto">
                <Users size={24} />
              </div>
              <div className="space-y-1">
                <h2 className="m3-title-medium text-on-surface">
                  Nenhum estudante cadastrado
                </h2>
                <p className="m3-body-small text-on-surface-variant max-w-xs mx-auto">
                  Cadastre seus estudantes para acompanhar publicações, lições e
                  datas de retorno.
                </p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={expressiveFastSpatial}
                onClick={handleOpenNewStudent}
                className="h-11 px-5 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus size={18} />
                <span>Cadastrar primeiro estudante</span>
              </motion.button>
            </div>
          ) : filteredAndSortedStudents.length === 0 ? (
            <div className="rounded-[24px] bg-surface-container-low border border-outline-variant/40 px-5 py-8 text-center space-y-1.5">
              <p className="m3-title-small text-on-surface">
                Nenhum resultado encontrado
              </p>
              <p className="m3-body-small text-on-surface-variant">
                Tente buscar por outro termo ou altere o filtro acima.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-3.5 items-stretch">
              {filteredAndSortedStudents.map((student) => {
                const returnBadge = getReturnBadge(
                  student.next_visit_date,
                  todayStr,
                );
                const bookSummary = [
                  student.publication,
                  student.current_lesson,
                ]
                  .filter(Boolean)
                  .join(' · ');
                const isPendingSync = student.id.startsWith('temp-');

                return (
                  <motion.button
                    key={student.id}
                    layout="position"
                    type="button"
                    disabled={isPendingSync}
                    whileTap={isPendingSync ? undefined : { scale: 0.985 }}
                    transition={expressiveFastSpatial}
                    onClick={() => setSelectedStudentId(student.id)}
                    className={`w-full h-full text-left rounded-[24px] bg-surface-container-low border border-outline-variant/40 p-4 space-y-2 transition-colors ${
                      isPendingSync
                        ? 'opacity-80 cursor-default'
                        : 'hover:bg-surface-container cursor-pointer'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="m3-title-medium text-on-surface truncate">
                            {student.name}
                          </h3>
                          {student.status !== 'active' && (
                            <span className="px-2 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant m3-label-small">
                              {student.status === 'paused'
                                ? 'Pausado'
                                : 'Arquivado'}
                            </span>
                          )}
                        </div>
                      </div>

                      {returnBadge && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full m3-label-small shrink-0 ${returnBadge.className}`}
                        >
                          {returnBadge.label}
                        </span>
                      )}
                    </div>

                    {bookSummary && (
                      <p className="m3-body-medium text-on-surface-variant flex items-center gap-1.5">
                        <BookOpen size={14} className="shrink-0 text-tertiary" />
                        <span className="truncate">{bookSummary}</span>
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-0.5 m3-body-small text-on-surface-variant">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar size={13} />
                        {student.last_visit_date
                          ? `Última visita: ${formatFriendlyDate(student.last_visit_date)}`
                          : 'Sem visitas registradas'}
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </section>
      </motion.div>

      {/* Bottom Sheets */}
      <StudentDetailSheet
        student={selectedStudent}
        onClose={() => setSelectedStudentId(null)}
        onEditStudent={handleOpenEditStudent}
        onDeleteStudent={handleDeleteStudent}
        onRecordVisit={handleOpenRecordVisit}
        onEditVisit={handleOpenEditVisit}
        onDeleteVisit={handleDeleteVisit}
      />

      <StudentFormSheet
        open={formSheetOpen}
        student={editingStudent}
        onClose={() => {
          setFormSheetOpen(false);
          setEditingStudent(null);
        }}
        onSave={handleSaveStudent}
      />

      <RecordVisitSheet
        open={visitSheetOpen}
        student={selectedStudent}
        editingVisit={editingVisit}
        onClose={() => {
          setVisitSheetOpen(false);
          setEditingVisit(null);
        }}
        onConfirm={handleConfirmVisit}
      />

      {/* M3 Floating Snackbar above Bottom Navigation Bar */}
      <AnimatePresence>
        {snackbar && (
          <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+92px)] md:bottom-[calc(env(safe-area-inset-bottom,0px)+24px)] inset-x-0 z-40 px-4 md:pl-[100px] md:pr-8 pointer-events-none flex justify-center">
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={expressiveFastSpatial}
              role="status"
              aria-live="polite"
              className={`pointer-events-auto max-w-md w-full rounded-2xl px-4 py-3 shadow-lg flex items-center justify-between gap-3 ${
                snackbar.tone === 'error'
                  ? 'bg-error-container text-on-error-container'
                  : 'bg-inverse-surface text-inverse-on-surface'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {snackbar.tone === 'error' ? (
                  <AlertCircle size={18} className="shrink-0" />
                ) : (
                  <Check size={18} className="shrink-0 text-inverse-primary" />
                )}
                <span className="m3-body-medium">{snackbar.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setSnackbar(null)}
                className={`m3-label-large shrink-0 cursor-pointer ${
                  snackbar.tone === 'error'
                    ? 'text-on-error-container'
                    : 'text-inverse-primary'
                }`}
              >
                OK
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
