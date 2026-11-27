import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Calendar,
  Check,
  HeartHandshake,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import { FamilyDetailSheet } from '../components/shepherding/FamilyDetailSheet';
import { FamilyFormSheet } from '../components/shepherding/FamilyFormSheet';
import { GroupReportsChecklist } from '../components/shepherding/GroupReportsChecklist';
import {
  RecordShepherdVisitSheet,
  type RecordShepherdVisitConfirmPayload,
} from '../components/shepherding/RecordShepherdVisitSheet';
import {
  useShepherdFamilies,
  useShepherdFamilyMutations,
  useShepherdVisitMutations,
  type ShepherdFamilyFormInput,
} from '../hooks/useShepherding';
import {
  addMonthsToLocalDate,
  formatFriendlyDate,
  getDaysDiffLocal,
  getLocalDateString,
} from '../lib/dateUtils';
import {
  expressiveDefaultSpatial,
  expressiveFastSpatial,
} from '../lib/motion';
import type {
  ShepherdFamily,
  ShepherdPriority,
  ShepherdVisit,
} from '../types/database';

type ShepherdingTab = 'visits' | 'reports';
type FilterMode = 'all' | 'needs_visit' | 'scheduled' | 'priority';

const FILTER_CHIPS: { value: FilterMode; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'needs_visit', label: 'Precisam de visita' },
  { value: 'scheduled', label: 'Agendadas' },
  { value: 'priority', label: 'Prioridade' },
];

const PRIORITY_RANK: Record<ShepherdPriority, number> = {
  urgent: 0,
  attention: 1,
  normal: 2,
};

interface SnackbarState {
  message: string;
  tone: 'default' | 'error';
}

function needsShepherdVisit(family: ShepherdFamily, todayStr: string): boolean {
  if (!family.last_visit_date) {
    return true;
  }
  if (family.next_visit_date) {
    return family.next_visit_date <= todayStr;
  }
  return addMonthsToLocalDate(family.last_visit_date, 8) <= todayStr;
}

function formatTimeSinceLastVisit(
  lastVisitDate: string | null,
  todayStr: string,
  isOverdue: boolean,
): { label: string; isOverdue: boolean } {
  if (!lastVisitDate) {
    return { label: 'Nunca visitada', isOverdue: true };
  }

  const days = getDaysDiffLocal(lastVisitDate, todayStr);

  if (days <= 0) {
    return { label: 'Visitada hoje', isOverdue };
  }
  if (days === 1) {
    return { label: 'Ontem', isOverdue };
  }
  if (days < 30) {
    return { label: `Há ${days} dias`, isOverdue };
  }

  const months = Math.floor(days / 30);
  if (months === 1) {
    return { label: 'Há 1 mês', isOverdue };
  }
  return { label: `Há ${months} meses`, isOverdue };
}

function getNextVisitBadge(
  nextVisitDate: string | null,
  todayStr: string,
): { label: string; className: string } | null {
  if (!nextVisitDate) return null;

  const diffDays = getDaysDiffLocal(todayStr, nextVisitDate);
  if (diffDays < 0) {
    return {
      label: `Agendada (${formatFriendlyDate(nextVisitDate)})`,
      className: 'bg-error-container/75 text-on-error-container',
    };
  }
  if (diffDays === 0) {
    return {
      label: 'Visita hoje',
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
    label: formatFriendlyDate(nextVisitDate),
    className: 'bg-secondary-container text-on-secondary-container',
  };
}

export function ShepherdingPage() {
  const todayStr = getLocalDateString();
  const { data: families = [], isLoading } = useShepherdFamilies();
  const { createFamily, updateFamily, deleteFamily } =
    useShepherdFamilyMutations();
  const { recordVisit, updateVisit, deleteVisit } = useShepherdVisitMutations();

  const [activeTab, setActiveTab] = useState<ShepherdingTab>('visits');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');

  const [selectedFamilyId, setSelectedFamilyId] = useState<string | null>(null);
  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [editingFamily, setEditingFamily] = useState<ShepherdFamily | null>(
    null,
  );

  const [visitSheetOpen, setVisitSheetOpen] = useState(false);
  const [editingVisit, setEditingVisit] = useState<ShepherdVisit | null>(null);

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

  const selectedFamily = useMemo(
    () => families.find((f) => f.id === selectedFamilyId) ?? null,
    [families, selectedFamilyId],
  );

  const stats = useMemo(() => {
    let needsVisitCount = 0;
    let scheduledCount = 0;

    for (const family of families) {
      if (needsShepherdVisit(family, todayStr)) {
        needsVisitCount += 1;
      }
      if (family.next_visit_date && family.next_visit_date > todayStr) {
        scheduledCount += 1;
      }
    }

    return {
      totalCount: families.length,
      needsVisitCount,
      scheduledCount,
    };
  }, [families, todayStr]);

  const filteredAndSortedFamilies = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = families.filter((family) => {
      if (filterMode === 'needs_visit') {
        if (!needsShepherdVisit(family, todayStr)) return false;
      } else if (filterMode === 'scheduled') {
        if (!family.next_visit_date || family.next_visit_date <= todayStr) {
          return false;
        }
      } else if (filterMode === 'priority') {
        if (family.priority !== 'urgent' && family.priority !== 'attention') {
          return false;
        }
      }

      if (!query) return true;
      return (
        family.family_name.toLowerCase().includes(query) ||
        family.members_names.toLowerCase().includes(query)
      );
    });

    return [...filtered].sort((a, b) => {
      const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (rankDiff !== 0) return rankDiff;

      const aNext = a.next_visit_date;
      const bNext = b.next_visit_date;
      if (aNext && bNext && aNext !== bNext) {
        return aNext.localeCompare(bNext);
      }
      if (aNext && !bNext) return -1;
      if (!aNext && bNext) return 1;

      const aLast = a.last_visit_date;
      const bLast = b.last_visit_date;
      if (!aLast && bLast) return -1;
      if (aLast && !bLast) return 1;
      if (aLast && bLast && aLast !== bLast) {
        return aLast.localeCompare(bLast);
      }

      return a.family_name.localeCompare(b.family_name, 'pt-BR');
    });
  }, [families, searchQuery, filterMode, todayStr]);

  const handleOpenNewFamily = () => {
    setEditingFamily(null);
    setFormSheetOpen(true);
  };

  const handleOpenEditFamily = (family: ShepherdFamily) => {
    setEditingFamily(family);
    setFormSheetOpen(true);
  };

  const handleSaveFamily = (payload: ShepherdFamilyFormInput) => {
    setFormSheetOpen(false);

    if (editingFamily) {
      updateFamily.mutate(
        { id: editingFamily.id, ...payload },
        {
          onSuccess: () => {
            showSnackbar('Família atualizada!');
          },
          onError: () => {
            showSnackbar('Não foi possível atualizar a família.', 'error');
          },
        },
      );
    } else {
      createFamily.mutate(payload, {
        onSuccess: () => {
          showSnackbar('Família adicionada ao pastoreio!');
        },
        onError: () => {
          showSnackbar('Não foi possível cadastrar a família.', 'error');
        },
      });
    }

    setEditingFamily(null);
  };

  const handleDeleteFamily = (family: ShepherdFamily) => {
    setSelectedFamilyId(null);
    deleteFamily.mutate(family.id, {
      onSuccess: () => {
        showSnackbar('Família removida.');
      },
      onError: () => {
        showSnackbar('Não foi possível excluir a família.', 'error');
      },
    });
  };

  const handleOpenRecordVisit = () => {
    setEditingVisit(null);
    setVisitSheetOpen(true);
  };

  const handleOpenEditVisit = (visit: ShepherdVisit) => {
    setEditingVisit(visit);
    setVisitSheetOpen(true);
  };

  const handleConfirmVisit = (payload: RecordShepherdVisitConfirmPayload) => {
    if (!selectedFamily) return;
    setVisitSheetOpen(false);

    if (editingVisit) {
      updateVisit.mutate(
        {
          id: editingVisit.id,
          familyId: selectedFamily.id,
          visit_date: payload.visit_date,
          companion: payload.companion,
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
          familyId: selectedFamily.id,
          visit_date: payload.visit_date,
          companion: payload.companion,
          summary: payload.summary,
          next_visit_date: payload.next_visit_date,
        },
        {
          onSuccess: () => {
            showSnackbar('Visita de pastoreio registrada!');
          },
          onError: () => {
            showSnackbar('Não foi possível registrar a visita.', 'error');
          },
        },
      );
    }

    setEditingVisit(null);
  };

  const handleDeleteVisit = (visit: ShepherdVisit) => {
    deleteVisit.mutate(
      { id: visit.id, familyId: visit.family_id },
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
          <h1 className="m3-headline-small text-on-surface">Pastoreio</h1>
          {activeTab === 'visits' && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={expressiveFastSpatial}
              onClick={handleOpenNewFamily}
              className="h-10 px-4 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus size={18} strokeWidth={2.5} />
              <span>Nova família</span>
            </motion.button>
          )}
        </header>

        {/* M3 Segmented Button (Visitas | Relatórios) */}
        <div
          role="tablist"
          aria-label="Modo de visualização do pastoreio"
          className="grid grid-cols-2 p-1 rounded-full bg-surface-container-high border border-outline-variant/40"
        >
          {(
            [
              { value: 'visits', label: 'Visitas' },
              { value: 'reports', label: 'Relatórios' },
            ] as const
          ).map((tab) => {
            const isSelected = activeTab === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(tab.value)}
                className="relative h-10 rounded-full m3-label-large flex items-center justify-center cursor-pointer select-none"
              >
                {isSelected && (
                  <motion.span
                    layoutId="shepherding-segmented-pill"
                    transition={expressiveFastSpatial}
                    className="absolute inset-0 rounded-full bg-secondary-container shadow-xs"
                  />
                )}
                <span
                  className={`relative z-10 inline-flex items-center gap-1.5 transition-colors ${
                    isSelected
                      ? 'text-on-secondary-container'
                      : 'text-on-surface-variant'
                  }`}
                >
                  {isSelected && <Check size={15} strokeWidth={2.5} />}
                  <span>{tab.label}</span>
                </span>
              </button>
            );
          })}
        </div>

        {activeTab === 'reports' ? (
          <GroupReportsChecklist
            families={families}
            onShowSnackbar={showSnackbar}
          />
        ) : (
          <>
            {/* 1. Dashboard Compacto (3 Indicadores Tonais) */}
        <section
          aria-label="Resumo de pastoreio"
          className="grid grid-cols-3 gap-2.5"
        >
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className="rounded-[22px] bg-surface-container-low border border-outline-variant/40 p-3.5 text-left hover:bg-surface-container transition-colors cursor-pointer"
          >
            <span className="m3-headline-small tabular-nums text-on-surface block">
              {stats.totalCount}
            </span>
            <span className="m3-label-small text-on-surface-variant block mt-0.5 leading-tight">
              Famílias
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilterMode('needs_visit')}
            className={`rounded-[22px] border p-3.5 text-left transition-colors cursor-pointer ${
              stats.needsVisitCount > 0
                ? 'bg-tertiary-container/70 border-tertiary/25 text-on-tertiary-container'
                : 'bg-surface-container-low border-outline-variant/40 text-on-surface hover:bg-surface-container'
            }`}
          >
            <span className="m3-headline-small tabular-nums block">
              {stats.needsVisitCount}
            </span>
            <span className="m3-label-small opacity-85 block mt-0.5 leading-tight">
              Precisam visita
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilterMode('scheduled')}
            className="rounded-[22px] bg-primary-container/60 border border-primary/20 text-on-primary-container p-3.5 text-left hover:brightness-95 transition-all cursor-pointer"
          >
            <span className="m3-headline-small tabular-nums block">
              {stats.scheduledCount}
            </span>
            <span className="m3-label-small opacity-85 block mt-0.5 leading-tight">
              Agendadas
            </span>
          </button>
        </section>

        {/* 2. Busca Pill + Filter Chips */}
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
              placeholder="Buscar família ou integrante..."
              aria-label="Buscar famílias"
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

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {FILTER_CHIPS.map((chip) => {
              const isSelected = filterMode === chip.value;
              return (
                <motion.button
                  key={chip.value}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  transition={expressiveFastSpatial}
                  onClick={() => setFilterMode(chip.value)}
                  className={`h-9 px-3.5 rounded-full m3-label-large inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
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
        </section>

        {/* 3. Lista de Famílias */}
        <section aria-label="Famílias do grupo" className="space-y-3">
          {isLoading && families.length === 0 ? (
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
          ) : families.length === 0 ? (
            <div className="rounded-[28px] bg-surface-container-low border border-outline-variant/40 px-6 py-10 text-center space-y-3">
              <div className="h-12 w-12 rounded-2xl bg-tertiary-container text-on-tertiary-container flex items-center justify-center mx-auto">
                <HeartHandshake size={24} />
              </div>
              <div className="space-y-1">
                <h2 className="m3-title-medium text-on-surface">
                  Nenhuma família cadastrada
                </h2>
                <p className="m3-body-small text-on-surface-variant max-w-xs mx-auto">
                  Organize seu grupo de serviço, registre visitas de pastoreio e
                  acompanhe prioridades com privacidade.
                </p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={expressiveFastSpatial}
                onClick={handleOpenNewFamily}
                className="h-11 px-5 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus size={18} />
                <span>Cadastrar primeira família</span>
              </motion.button>
            </div>
          ) : filteredAndSortedFamilies.length === 0 ? (
            <div className="rounded-[24px] bg-surface-container-low border border-outline-variant/40 px-5 py-8 text-center space-y-1.5">
              <p className="m3-title-small text-on-surface">
                Nenhuma família encontrada
              </p>
              <p className="m3-body-small text-on-surface-variant">
                Tente buscar por outro termo ou altere o filtro acima.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-3.5 items-stretch">
              {filteredAndSortedFamilies.map((family) => {
                const isOverdue = needsShepherdVisit(family, todayStr);
                const lastVisitInfo = formatTimeSinceLastVisit(
                  family.last_visit_date,
                  todayStr,
                  isOverdue,
                );
                const nextVisitBadge = getNextVisitBadge(
                  family.next_visit_date,
                  todayStr,
                );
                const isPendingSync = family.id.startsWith('temp-');

                return (
                  <motion.button
                    key={family.id}
                    layout="position"
                    type="button"
                    disabled={isPendingSync}
                    whileTap={isPendingSync ? undefined : { scale: 0.985 }}
                    transition={expressiveFastSpatial}
                    onClick={() => setSelectedFamilyId(family.id)}
                    className={`w-full h-full text-left rounded-[24px] bg-surface-container-low border border-outline-variant/40 p-4 space-y-2 transition-colors ${
                      isPendingSync
                        ? 'opacity-80 cursor-default'
                        : 'hover:bg-surface-container cursor-pointer'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <h3 className="m3-title-medium text-on-surface truncate">
                        {family.family_name}
                      </h3>

                      {family.priority !== 'normal' && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full m3-label-small shrink-0 ${
                            family.priority === 'urgent'
                              ? 'bg-error-container text-on-error-container'
                              : 'bg-tertiary-container text-on-tertiary-container'
                          }`}
                        >
                          {family.priority === 'urgent' ? 'Urgente' : 'Atenção'}
                        </span>
                      )}
                    </div>

                    {family.members_names && (
                      <p className="m3-body-medium text-on-surface-variant flex items-center gap-1.5">
                        <Users size={14} className="shrink-0 text-tertiary" />
                        <span className="truncate">{family.members_names}</span>
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                      <span
                        className={`m3-body-small inline-flex items-center gap-1.5 ${
                          lastVisitInfo.isOverdue
                            ? 'text-tertiary font-medium'
                            : 'text-on-surface-variant'
                        }`}
                      >
                        <Calendar size={13} />
                        {lastVisitInfo.label}
                      </span>

                      {nextVisitBadge && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full m3-label-small ${nextVisitBadge.className}`}
                        >
                          {nextVisitBadge.label}
                        </span>
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          )}
        </section>
          </>
        )}
      </motion.div>

      {/* Bottom Sheets */}
      <FamilyDetailSheet
        family={selectedFamily}
        onClose={() => setSelectedFamilyId(null)}
        onEditFamily={handleOpenEditFamily}
        onDeleteFamily={handleDeleteFamily}
        onRecordVisit={handleOpenRecordVisit}
        onEditVisit={handleOpenEditVisit}
        onDeleteVisit={handleDeleteVisit}
      />

      <FamilyFormSheet
        open={formSheetOpen}
        family={editingFamily}
        onClose={() => {
          setFormSheetOpen(false);
          setEditingFamily(null);
        }}
        onSave={handleSaveFamily}
      />

      <RecordShepherdVisitSheet
        open={visitSheetOpen}
        family={selectedFamily}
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
