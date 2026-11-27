import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Sparkles,
} from 'lucide-react';
import {
  buildGroupMembersList,
  useGroupReportChecks,
  useToggleGroupReport,
} from '../../hooks/useGroupReports';
import {
  formatYearMonthLabel,
  getLocalYearMonth,
  shiftYearMonth,
} from '../../lib/dateUtils';
import {
  expressiveDefaultSpatial,
  expressiveFastSpatial,
} from '../../lib/motion';
import type { ShepherdFamily } from '../../types/database';

type ChecklistFilter = 'all' | 'pending' | 'submitted';

interface GroupReportsChecklistProps {
  families: ShepherdFamily[];
  onShowSnackbar: (message: string, tone?: 'default' | 'error') => void;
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
      // Fallback for iOS Safari PWA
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
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function GroupReportsChecklist({
  families,
  onShowSnackbar,
}: GroupReportsChecklistProps) {
  const currentYearMonth = getLocalYearMonth();
  const [selectedMonth, setSelectedMonth] = useState(currentYearMonth);
  const [filter, setFilter] = useState<ChecklistFilter>('all');

  const { data: checks = [], isLoading } = useGroupReportChecks(selectedMonth);
  const toggleReport = useToggleGroupReport();

  const members = useMemo(() => buildGroupMembersList(families), [families]);

  const submittedMap = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const check of checks) {
      map.set(check.member_key, check.submitted);
    }
    return map;
  }, [checks]);

  const { submittedCount, pendingMembers, filteredMembers } = useMemo(() => {
    const pending: typeof members = [];
    const submitted: typeof members = [];

    for (const member of members) {
      if (submittedMap.get(member.member_key)) {
        submitted.push(member);
      } else {
        pending.push(member);
      }
    }

    const list =
      filter === 'pending'
        ? pending
        : filter === 'submitted'
          ? submitted
          : members;

    return {
      submittedCount: submitted.length,
      pendingMembers: pending,
      filteredMembers: list,
    };
  }, [members, submittedMap, filter]);

  const totalCount = members.length;
  const progressPercent =
    totalCount > 0 ? Math.round((submittedCount / totalCount) * 100) : 0;
  const isComplete = totalCount > 0 && submittedCount === totalCount;

  const handleToggleMember = (memberKey: string, memberName: string) => {
    const currentlySubmitted = Boolean(submittedMap.get(memberKey));
    toggleReport.mutate(
      {
        year_month: selectedMonth,
        member_key: memberKey,
        member_name: memberName,
        submitted: !currentlySubmitted,
      },
      {
        onError: () => {
          onShowSnackbar(
            'Não foi possível atualizar o checklist. Tente novamente.',
            'error',
          );
        },
      },
    );
  };

  const handleCopyPending = async () => {
    if (pendingMembers.length === 0) return;
    const monthLabel = formatYearMonthLabel(selectedMonth);
    const lines = [
      `Relatórios pendentes — ${monthLabel}:`,
      ...pendingMembers.map((m) => `• ${m.member_name}`),
    ];
    const ok = await copyTextSafe(lines.join('\n'));
    if (ok) {
      onShowSnackbar('Lista de pendentes copiada!');
    } else {
      onShowSnackbar('Não foi possível copiar a lista.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Month Selector */}
      <section
        aria-label="Seleção do mês do checklist"
        className="rounded-[24px] bg-surface-container-low border border-outline-variant/40 px-4 py-3 flex items-center justify-between gap-2"
      >
        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          transition={expressiveFastSpatial}
          onClick={() => setSelectedMonth((prev) => shiftYearMonth(prev, -1))}
          aria-label="Mês anterior"
          className="h-9 w-9 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center hover:bg-surface-container-highest transition-colors cursor-pointer"
        >
          <ChevronLeft size={19} />
        </motion.button>

        <button
          type="button"
          onClick={() => setSelectedMonth(currentYearMonth)}
          title={
            selectedMonth !== currentYearMonth
              ? 'Voltar para o mês atual'
              : undefined
          }
          className="flex flex-col items-center cursor-pointer"
        >
          <span className="m3-title-medium text-on-surface">
            {formatYearMonthLabel(selectedMonth)}
          </span>
          {selectedMonth !== currentYearMonth && (
            <span className="m3-label-small text-primary-text">
              Voltar para o mês atual
            </span>
          )}
        </button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.9 }}
          transition={expressiveFastSpatial}
          onClick={() => setSelectedMonth((prev) => shiftYearMonth(prev, 1))}
          aria-label="Próximo mês"
          className="h-9 w-9 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center hover:bg-surface-container-highest transition-colors cursor-pointer"
        >
          <ChevronRight size={19} />
        </motion.button>
      </section>

      {/* Progress Card */}
      <section
        aria-label="Progresso dos relatórios do grupo"
        className="rounded-[28px] bg-surface-container-low border border-outline-variant/40 p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <span className="m3-label-medium text-on-surface-variant block">
              Relatórios do grupo
            </span>
            <span className="m3-headline-small tabular-nums text-on-surface">
              {submittedCount} / {totalCount}{' '}
              <span className="m3-body-medium text-on-surface-variant font-normal">
                entregues
              </span>
            </span>
          </div>

          {isComplete ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-container text-on-success-container m3-label-medium">
              <Sparkles size={14} />
              Grupo completo! 🎉
            </span>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={expressiveFastSpatial}
              onClick={() => void handleCopyPending()}
              className="h-9 px-3.5 rounded-full bg-secondary-container text-on-secondary-container m3-label-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy size={14} />
              <span>Copiar pendentes</span>
            </motion.button>
          )}
        </div>

        <div
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progresso de entrega dos relatórios"
          className="h-2.5 w-full rounded-full bg-surface-container-highest overflow-hidden"
        >
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={expressiveDefaultSpatial}
            className={`h-full rounded-full ${
              isComplete ? 'bg-success' : 'bg-primary'
            }`}
          />
        </div>
      </section>

      {/* Quick Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
        {(
          [
            { value: 'all', label: `Todos (${totalCount})` },
            { value: 'pending', label: `Pendentes (${pendingMembers.length})` },
            { value: 'submitted', label: `Entregues (${submittedCount})` },
          ] as const
        ).map((chip) => {
          const isSelected = filter === chip.value;
          return (
            <motion.button
              key={chip.value}
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={expressiveFastSpatial}
              onClick={() => setFilter(chip.value)}
              className={`h-9 px-3.5 rounded-full m3-label-large inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 tabular-nums ${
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

      {/* Tactile Checklist */}
      <section aria-label="Lista de integrantes" className="space-y-2">
        {isLoading && checks.length === 0 ? (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-14 rounded-[20px] bg-surface-container-low border border-outline-variant/30 animate-pulse"
              />
            ))}
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="rounded-[24px] bg-surface-container-low border border-outline-variant/40 px-5 py-8 text-center space-y-1">
            <p className="m3-title-small text-on-surface">
              {filter === 'pending'
                ? 'Nenhum relatório pendente!'
                : 'Nenhum integrante nesta visualização'}
            </p>
            <p className="m3-body-small text-on-surface-variant">
              {filter === 'pending'
                ? 'Todos os integrantes do grupo já entregaram.'
                : 'Altere o filtro acima para ver os demais integrantes.'}
            </p>
          </div>
        ) : (
          filteredMembers.map((member) => {
            const isChecked = Boolean(submittedMap.get(member.member_key));

            return (
              <motion.button
                key={member.member_key}
                type="button"
                whileTap={{ scale: 0.985 }}
                transition={expressiveFastSpatial}
                onClick={() =>
                  handleToggleMember(member.member_key, member.member_name)
                }
                aria-pressed={isChecked}
                className={`w-full min-h-[56px] text-left rounded-[20px] border px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  isChecked
                    ? 'bg-primary-container/35 border-primary/25'
                    : 'bg-surface-container-low border-outline-variant/40 hover:bg-surface-container'
                }`}
              >
                <div className="min-w-0">
                  <span
                    className={`m3-title-small block truncate transition-colors ${
                      isChecked
                        ? 'text-on-surface/80 line-through decoration-primary/60'
                        : 'text-on-surface'
                    }`}
                  >
                    {member.member_name}
                  </span>
                  <span className="m3-body-small text-on-surface-variant block truncate">
                    {member.family_name}
                  </span>
                </div>

                <motion.span
                  animate={{
                    scale: isChecked ? [0.85, 1.08, 1] : 1,
                  }}
                  transition={expressiveFastSpatial}
                  className={`h-6 w-6 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                    isChecked
                      ? 'bg-primary border-primary text-on-primary'
                      : 'bg-surface-container-lowest border-outline text-transparent'
                  }`}
                >
                  <Check size={15} strokeWidth={3} />
                </motion.span>
              </motion.button>
            );
          })
        )}
      </section>
    </div>
  );
}
