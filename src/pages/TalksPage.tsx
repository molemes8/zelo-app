import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  BookOpenText,
  Calendar,
  Check,
  Clock,
  Pencil,
  Plus,
  Presentation,
  Search,
  X,
} from 'lucide-react';
import {
  useTalkMutations,
  useTalks,
  type UpdateTalkInput,
} from '../hooks/useTalks';
import { TalkEditorView } from '../components/talks/TalkEditorView';
import { TalkReaderModal } from '../components/talks/TalkReaderModal';
import {
  extractPlainText,
  getTalkTypeMeta,
  TALK_TYPE_OPTIONS,
} from '../components/talks/talkUtils';
import { formatFriendlyDate } from '../lib/dateUtils';
import {
  expressiveDefaultSpatial,
  expressiveFastSpatial,
} from '../lib/motion';
import type { Talk, TalkType } from '../types/database';

type FilterType = 'all' | TalkType;

interface SnackbarState {
  message: string;
  tone: 'default' | 'error';
}

export function TalksPage() {
  const { data: talks = [], isLoading } = useTalks();
  const { createTalk, updateTalk, deleteTalk } = useTalkMutations();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [editingTalkId, setEditingTalkId] = useState<string | null>(null);
  const [presentingTalk, setPresentingTalk] = useState<Talk | null>(null);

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

  const editingTalk = useMemo(
    () => talks.find((t) => t.id === editingTalkId) ?? null,
    [talks, editingTalkId],
  );

  const filteredTalks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return talks.filter((talk) => {
      if (filterType !== 'all' && talk.talk_type !== filterType) {
        return false;
      }
      if (!query) return true;
      return (
        talk.title.toLowerCase().includes(query) ||
        talk.theme.toLowerCase().includes(query)
      );
    });
  }, [talks, searchQuery, filterType]);

  const handleCreateTalk = async () => {
    try {
      const created = await createTalk.mutateAsync({
        title: 'Novo discurso',
        theme: '',
        talk_type: 'publico',
        duration_minutes: 30,
        scheduled_date: null,
        content_html: '',
      });
      setEditingTalkId(created.id);
    } catch {
      showSnackbar('Não foi possível criar o discurso.', 'error');
    }
  };

  const handleSaveTalk = async (input: UpdateTalkInput) => {
    return updateTalk.mutateAsync(input);
  };

  const handleDeleteTalk = (talk: Talk) => {
    setEditingTalkId(null);
    if (presentingTalk?.id === talk.id) {
      setPresentingTalk(null);
    }

    deleteTalk.mutate(talk.id, {
      onSuccess: () => {
        showSnackbar('Discurso excluído.');
      },
      onError: () => {
        showSnackbar('Não foi possível excluir o discurso.', 'error');
      },
    });
  };

  return (
    <>
      {editingTalk ? (
        <TalkEditorView
          key={editingTalk.id}
          talk={editingTalk}
          onBack={() => setEditingTalkId(null)}
          onSave={handleSaveTalk}
          onPresent={(draftTalk) => setPresentingTalk(draftTalk)}
          onDelete={handleDeleteTalk}
        />
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={expressiveDefaultSpatial}
          className="space-y-4"
        >
          {/* Cabeçalho da Lista */}
          <header className="flex items-center justify-between gap-3 px-1">
            <div>
              <h1 className="m3-headline-small text-on-surface">Discursos</h1>
              <p className="m3-body-small text-on-surface-variant">
                Esboços e Modo Livro para a tribuna
              </p>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={expressiveFastSpatial}
              disabled={createTalk.isPending}
              onClick={() => void handleCreateTalk()}
              className="h-10 px-4 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60 shrink-0"
            >
              <Plus size={18} strokeWidth={2.5} />
              <span>Novo discurso</span>
            </motion.button>
          </header>

          {/* Busca rápida + Filtro por tipo */}
          <section aria-label="Busca e filtros de discursos" className="space-y-3">
            <div className="relative flex items-center">
              <Search
                size={18}
                className="absolute left-4 text-on-surface-variant pointer-events-none"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por título ou tema..."
                aria-label="Buscar discursos"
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
              {(
                [
                  { value: 'all', label: 'Todos' },
                  ...TALK_TYPE_OPTIONS.map((t) => ({
                    value: t.value,
                    label: t.label,
                  })),
                ] as { value: FilterType; label: string }[]
              ).map((chip) => {
                const isSelected = filterType === chip.value;
                return (
                  <motion.button
                    key={chip.value}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    transition={expressiveFastSpatial}
                    onClick={() => setFilterType(chip.value)}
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

          {/* Grade Responsiva de Discursos */}
          <section aria-label="Lista de discursos">
            {isLoading && talks.length === 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className={`h-40 rounded-[24px] bg-surface-container-low border border-outline-variant/30 animate-pulse ${
                      idx === 3 ? 'hidden md:block' : ''
                    }`}
                  />
                ))}
              </div>
            ) : talks.length === 0 ? (
              <div className="rounded-[28px] bg-surface-container-low border border-outline-variant/40 px-6 py-10 text-center space-y-3">
                <div className="h-12 w-12 rounded-2xl bg-primary-container text-on-primary-container flex items-center justify-center mx-auto">
                  <BookOpenText size={24} />
                </div>
                <div className="space-y-1">
                  <h2 className="m3-title-medium text-on-surface">
                    Nenhum discurso cadastrado
                  </h2>
                  <p className="m3-body-small text-on-surface-variant max-w-sm mx-auto">
                    Prepare esboços com formatação limpa, destaque textos
                    bíblicos e apresente em Modo Livro com cronômetro na
                    tribuna.
                  </p>
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={expressiveFastSpatial}
                  disabled={createTalk.isPending}
                  onClick={() => void handleCreateTalk()}
                  className="h-11 px-5 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Plus size={18} />
                  <span>Criar primeiro discurso</span>
                </motion.button>
              </div>
            ) : filteredTalks.length === 0 ? (
              <div className="rounded-[24px] bg-surface-container-low border border-outline-variant/40 px-5 py-8 text-center space-y-1.5">
                <p className="m3-title-small text-on-surface">
                  Nenhum discurso encontrado
                </p>
                <p className="m3-body-small text-on-surface-variant">
                  Tente buscar por outro título/tema ou altere o filtro acima.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
                {filteredTalks.map((talk) => {
                  const typeMeta = getTalkTypeMeta(talk.talk_type);
                  const preview = extractPlainText(talk.content_html);

                  return (
                    <article
                      key={talk.id}
                      className="rounded-[24px] bg-surface-container-low border border-outline-variant/45 p-4 md:p-5 flex flex-col justify-between gap-3.5 hover:bg-surface-container transition-colors"
                    >
                      <div className="space-y-2">
                        {/* Badges superiores */}
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full m3-label-small ${typeMeta.badgeClass}`}
                          >
                            {typeMeta.label}
                          </span>

                          <div className="flex items-center gap-2.5 m3-body-small text-on-surface-variant tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Clock size={13} />
                              <span>{talk.duration_minutes} min</span>
                            </span>
                            {talk.scheduled_date && (
                              <span className="inline-flex items-center gap-1">
                                <Calendar size={13} />
                                <span>
                                  {formatFriendlyDate(talk.scheduled_date)}
                                </span>
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Título e Tema */}
                        <div className="space-y-1">
                          <h2 className="m3-title-medium text-on-surface line-clamp-2">
                            {talk.title}
                          </h2>
                          {talk.theme ? (
                            <p className="m3-body-small text-on-surface-variant line-clamp-1">
                              {talk.theme}
                            </p>
                          ) : preview ? (
                            <p className="m3-body-small text-on-surface-variant/80 line-clamp-2">
                              {preview}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      {/* Ações diretas no card: Editar e Apresentar */}
                      <div className="flex items-center gap-2 pt-1">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          transition={expressiveFastSpatial}
                          onClick={() => setEditingTalkId(talk.id)}
                          className="flex-1 h-10 px-3.5 rounded-full bg-surface-container-high text-on-surface hover:bg-surface-container-highest m3-label-large inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Pencil size={15} />
                          <span>Editar</span>
                        </motion.button>

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          transition={expressiveFastSpatial}
                          onClick={() => setPresentingTalk(talk)}
                          className="flex-1 h-10 px-3.5 rounded-full bg-primary text-on-primary hover:brightness-105 m3-label-large inline-flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer"
                        >
                          <Presentation size={16} />
                          <span>Apresentar</span>
                        </motion.button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </motion.div>
      )}

      {/* Modo Livro / Tribuna em Tela Cheia */}
      <TalkReaderModal
        talk={presentingTalk}
        onClose={() => setPresentingTalk(null)}
      />

      {/* Snackbar flutuante M3 */}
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
