import { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  Bold,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  List,
  Loader2,
  Presentation,
  Redo2,
  Save,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
  X,
} from 'lucide-react';
import type { UpdateTalkInput } from '../../hooks/useTalks';
import { expressiveFastSpatial } from '../../lib/motion';
import type { Talk, TalkType } from '../../types/database';
import {
  cleanPastedWordHtml,
  QUICK_DURATION_CHIPS,
  TALK_TYPE_OPTIONS,
} from './talkUtils';
import './talks.css';

type SaveStatus = 'saved' | 'dirty' | 'saving' | 'error';

interface TalkEditorViewProps {
  talk: Talk;
  onBack: () => void;
  onSave: (input: UpdateTalkInput) => Promise<Talk | void>;
  onPresent: (draftTalk: Talk) => void;
  onDelete: (talk: Talk) => void;
}

interface ToolbarButtonProps {
  active?: boolean;
  disabled?: boolean;
  title: string;
  onClick: () => void;
  variant?: 'default' | 'verse' | 'highlight';
  children: React.ReactNode;
}

function ToolbarButton({
  active = false,
  disabled = false,
  title,
  onClick,
  variant = 'default',
  children,
}: ToolbarButtonProps) {
  let activeClass = 'bg-primary-container text-on-primary-container';
  if (variant === 'verse') {
    activeClass = 'bg-tertiary-container text-on-tertiary-container';
  } else if (variant === 'highlight') {
    activeClass = 'bg-secondary-container text-on-secondary-container';
  }

  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => {
        // Mantém seleção/foco no editor (especialmente importante no tablet)
        e.preventDefault();
      }}
      onClick={onClick}
      className={`h-9 min-w-9 px-2 rounded-xl inline-flex items-center justify-center gap-1.5 m3-label-medium transition-colors cursor-pointer shrink-0 disabled:opacity-35 disabled:cursor-not-allowed ${
        active
          ? activeClass
          : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
      }`}
    >
      {children}
    </button>
  );
}

export function TalkEditorView({
  talk,
  onBack,
  onSave,
  onPresent,
  onDelete,
}: TalkEditorViewProps) {
  const [title, setTitle] = useState(talk.title);
  const [theme, setTheme] = useState(talk.theme);
  const [talkType, setTalkType] = useState<TalkType>(talk.talk_type);
  const [durationMinutes, setDurationMinutes] = useState<number>(
    talk.duration_minutes || 30,
  );
  const [scheduledDate, setScheduledDate] = useState<string>(
    talk.scheduled_date ?? '',
  );
  const [contentHtml, setContentHtml] = useState<string>(
    talk.content_html ?? '',
  );
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const autosaveTimerRef = useRef<number | undefined>(undefined);
  const isDirtyRef = useRef(false);
  const isMountedRef = useRef(true);
  const savePromiseRef = useRef<Promise<void> | null>(null);
  const latestPayloadRef = useRef<UpdateTalkInput>({
    id: talk.id,
    title: talk.title,
    theme: talk.theme,
    talk_type: talk.talk_type,
    duration_minutes: talk.duration_minutes || 30,
    scheduled_date: talk.scheduled_date,
    content_html: talk.content_html ?? '',
  });

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      window.clearTimeout(autosaveTimerRef.current);
    };
  }, []);

  const persistNow = useCallback(async () => {
    window.clearTimeout(autosaveTimerRef.current);
    if (!isDirtyRef.current) return;

    const payload = latestPayloadRef.current;
    isDirtyRef.current = false;
    if (isMountedRef.current) {
      setSaveStatus('saving');
    }

    const run = (async () => {
      try {
        await onSave(payload);
        if (isMountedRef.current) {
          setSaveStatus(isDirtyRef.current ? 'dirty' : 'saved');
        }
      } catch {
        isDirtyRef.current = true;
        if (isMountedRef.current) {
          setSaveStatus('error');
        }
      }
    })();

    savePromiseRef.current = run;
    await run;
  }, [onSave]);

  const scheduleAutosave = useCallback(
    (nextPayload: UpdateTalkInput) => {
      latestPayloadRef.current = nextPayload;
      isDirtyRef.current = true;
      setSaveStatus('dirty');
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = window.setTimeout(() => {
        void persistNow();
      }, 1500);
    },
    [persistNow],
  );

  const updateDraftField = useCallback(
    (partial: Partial<Omit<UpdateTalkInput, 'id'>>) => {
      const nextPayload: UpdateTalkInput = {
        ...latestPayloadRef.current,
        ...partial,
      };
      scheduleAutosave(nextPayload);
    },
    [scheduleAutosave],
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        underline: false,
      }),
      Underline,
      Highlight.configure({
        multicolor: false,
      }),
      Placeholder.configure({
        placeholder:
          'Escreva ou cole aqui o esboço do seu discurso (a colagem do Word/Google Docs é limpa automaticamente)...',
      }),
    ],
    content: talk.content_html || '',
    editorProps: {
      transformPastedHTML(html) {
        return cleanPastedWordHtml(html);
      },
      attributes: {
        spellcheck: 'true',
      },
    },
    onUpdate: ({ editor: instance }) => {
      const html = instance.getHTML();
      setContentHtml(html);
      updateDraftField({ content_html: html });
    },
  });

  // Atualiza campos apenas se o usuário trocar para outro discurso (outro ID)
  const currentTalkIdRef = useRef(talk.id);
  useEffect(() => {
    if (currentTalkIdRef.current === talk.id) return;
    currentTalkIdRef.current = talk.id;
    window.clearTimeout(autosaveTimerRef.current);
    isDirtyRef.current = false;

    setTitle(talk.title);
    setTheme(talk.theme);
    setTalkType(talk.talk_type);
    setDurationMinutes(talk.duration_minutes || 30);
    setScheduledDate(talk.scheduled_date ?? '');
    setContentHtml(talk.content_html ?? '');
    setSaveStatus('saved');
    setConfirmDelete(false);

    latestPayloadRef.current = {
      id: talk.id,
      title: talk.title,
      theme: talk.theme,
      talk_type: talk.talk_type,
      duration_minutes: talk.duration_minutes || 30,
      scheduled_date: talk.scheduled_date,
      content_html: talk.content_html ?? '',
    };

    if (editor) {
      editor.commands.setContent(talk.content_html || '', {
        emitUpdate: false,
      });
    }
  }, [talk, editor]);

  const buildCurrentTalkSnapshot = (): Talk => ({
    ...talk,
    title: title.trim() || 'Sem título',
    theme: theme.trim(),
    talk_type: talkType,
    duration_minutes: Math.max(1, Math.round(durationMinutes || 30)),
    scheduled_date: scheduledDate || null,
    content_html: editor ? editor.getHTML() : contentHtml,
    updated_at: new Date().toISOString(),
  });

  const handleBack = async () => {
    if (isDirtyRef.current) {
      await persistNow();
    } else if (savePromiseRef.current) {
      await savePromiseRef.current;
    }
    onBack();
  };

  const handleManualSave = async () => {
    if (!isDirtyRef.current) {
      // Força garantia visual de salvamento mesmo se o usuário clicar explicitamente
      isDirtyRef.current = true;
    }
    await persistNow();
  };

  const handlePresentClick = () => {
    const snapshot = buildCurrentTalkSnapshot();
    if (isDirtyRef.current) {
      void persistNow();
    }
    onPresent(snapshot);
  };

  const handleDurationInput = (raw: string) => {
    if (raw === '') {
      setDurationMinutes(0);
      return;
    }
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.max(1, Math.min(240, parsed));
    setDurationMinutes(clamped);
    updateDraftField({ duration_minutes: clamped });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={expressiveFastSpatial}
      className="space-y-4 pb-8"
    >
      {/* Top Action Bar do Editor */}
      <header className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={expressiveFastSpatial}
            onClick={() => void handleBack()}
            className="h-10 px-3.5 rounded-full bg-surface-container-low border border-outline-variant/50 text-on-surface hover:bg-surface-container m3-label-large inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft size={18} />
            <span>Discursos</span>
          </motion.button>

          {/* Indicador discreto de status */}
          <span
            role="status"
            aria-live="polite"
            className={`m3-label-medium inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${
              saveStatus === 'error'
                ? 'bg-error-container text-on-error-container'
                : saveStatus === 'saving'
                  ? 'bg-surface-container-high text-on-surface-variant'
                  : saveStatus === 'dirty'
                    ? 'bg-secondary-container/70 text-on-secondary-container'
                    : 'text-on-surface-variant'
            }`}
          >
            {saveStatus === 'saving' && (
              <>
                <Loader2 size={13} className="animate-spin" />
                <span>Salvando...</span>
              </>
            )}
            {saveStatus === 'saved' && (
              <>
                <Check size={13} className="text-success" />
                <span>Salvo</span>
              </>
            )}
            {saveStatus === 'dirty' && <span>Editando...</span>}
            {saveStatus === 'error' && (
              <>
                <AlertCircle size={13} />
                <span>Erro ao salvar</span>
              </>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            transition={expressiveFastSpatial}
            onClick={() => void handleManualSave()}
            disabled={saveStatus === 'saving'}
            className="h-10 px-3.5 rounded-full bg-surface-container-low border border-outline-variant/50 text-on-surface hover:bg-surface-container m3-label-large inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save size={16} />
            <span>Salvar</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            transition={expressiveFastSpatial}
            onClick={handlePresentClick}
            className="h-10 px-4 rounded-full bg-primary text-on-primary m3-label-large inline-flex items-center gap-1.5 shadow-sm hover:brightness-105 cursor-pointer"
          >
            <Presentation size={17} />
            <span>Apresentar</span>
          </motion.button>
        </div>
      </header>

      {/* Card de Metadados do Discurso */}
      <section
        aria-label="Informações do discurso"
        className="rounded-[24px] bg-surface-container-low border border-outline-variant/45 p-4 md:p-5 space-y-4"
      >
        <div className="space-y-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => {
              const val = e.target.value;
              setTitle(val);
              updateDraftField({ title: val });
            }}
            placeholder="Título do discurso..."
            aria-label="Título do discurso"
            className="w-full bg-transparent m3-headline-small text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none"
          />

          <input
            type="text"
            value={theme}
            onChange={(e) => {
              const val = e.target.value;
              setTheme(val);
              updateDraftField({ theme: val });
            }}
            placeholder="Tema, nº do esboço ou observação rápida (opcional)"
            aria-label="Tema ou esboço"
            className="w-full bg-transparent m3-body-medium text-on-surface-variant placeholder:text-on-surface-variant/55 focus:outline-none border-b border-outline-variant/40 focus:border-primary pb-2 transition-colors"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 pt-1">
          {/* Tipo */}
          <div className="md:col-span-5 space-y-1.5">
            <span className="m3-label-small text-on-surface-variant uppercase tracking-wider block">
              Tipo
            </span>
            <div className="flex flex-wrap gap-1.5">
              {TALK_TYPE_OPTIONS.map((opt) => {
                const selected = talkType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setTalkType(opt.value);
                      updateDraftField({ talk_type: opt.value });
                    }}
                    className={`h-8 px-3 rounded-full m3-label-medium transition-colors cursor-pointer ${
                      selected
                        ? 'bg-secondary-container text-on-secondary-container'
                        : 'bg-surface-container border border-outline-variant/45 text-on-surface-variant hover:bg-surface-container-high'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Duração */}
          <div className="md:col-span-4 space-y-1.5">
            <span className="m3-label-small text-on-surface-variant uppercase tracking-wider flex items-center gap-1">
              <Clock size={12} />
              <span>Duração (min)</span>
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {QUICK_DURATION_CHIPS.map((mins) => {
                const selected = durationMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => {
                      setDurationMinutes(mins);
                      updateDraftField({ duration_minutes: mins });
                    }}
                    className={`h-8 px-2.5 rounded-full m3-label-medium tabular-nums transition-colors cursor-pointer ${
                      selected
                        ? 'bg-primary-container text-on-primary-container'
                        : 'bg-surface-container border border-outline-variant/45 text-on-surface-variant hover:bg-surface-container-high'
                    }`}
                  >
                    {mins}
                  </button>
                );
              })}
              <input
                type="number"
                min={1}
                max={240}
                value={durationMinutes || ''}
                onChange={(e) => handleDurationInput(e.target.value)}
                onBlur={() => {
                  if (!durationMinutes || durationMinutes < 1) {
                    setDurationMinutes(30);
                    updateDraftField({ duration_minutes: 30 });
                  }
                }}
                aria-label="Duração em minutos"
                className="w-16 h-8 px-2.5 rounded-full bg-surface-container border border-outline-variant/50 m3-label-medium tabular-nums text-on-surface text-center focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          {/* Data opcional */}
          <div className="md:col-span-3 space-y-1.5">
            <span className="m3-label-small text-on-surface-variant uppercase tracking-wider flex items-center gap-1">
              <Calendar size={12} />
              <span>Data (opcional)</span>
            </span>
            <div className="relative flex items-center">
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setScheduledDate(val);
                  updateDraftField({ scheduled_date: val || null });
                }}
                aria-label="Data do discurso"
                className="w-full h-8 px-3 pr-7 rounded-full bg-surface-container border border-outline-variant/50 m3-label-medium tabular-nums text-on-surface focus:border-primary focus:outline-none"
              />
              {scheduledDate && (
                <button
                  type="button"
                  onClick={() => {
                    setScheduledDate('');
                    updateDraftField({ scheduled_date: null });
                  }}
                  aria-label="Limpar data"
                  className="absolute right-1.5 h-6 w-6 rounded-full text-on-surface-variant hover:bg-surface-container-high flex items-center justify-center cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Editor estilo Word com Toolbar Fixa */}
      <section
        aria-label="Conteúdo do discurso"
        className="rounded-[24px] bg-surface-container-lowest border border-outline-variant/50 shadow-xs overflow-clip"
      >
        {/* Toolbar Fixa */}
        <div
          role="toolbar"
          aria-label="Formatação do discurso"
          className="sticky top-16 z-20 flex items-center gap-1 px-2.5 py-2 overflow-x-auto border-b border-outline-variant/45 backdrop-blur-xl"
          style={{ background: 'var(--liquid-glass-bg)' }}
        >
          <ToolbarButton
            title="Título (H2)"
            active={Boolean(editor?.isActive('heading', { level: 2 }))}
            onClick={() =>
              editor?.chain().focus().toggleHeading({ level: 2 }).run()
            }
          >
            <Heading2 size={18} />
          </ToolbarButton>

          <ToolbarButton
            title="Subtítulo (H3)"
            active={Boolean(editor?.isActive('heading', { level: 3 }))}
            onClick={() =>
              editor?.chain().focus().toggleHeading({ level: 3 }).run()
            }
          >
            <Heading3 size={18} />
          </ToolbarButton>

          <span
            aria-hidden="true"
            className="h-5 w-px bg-outline-variant/60 mx-1 shrink-0"
          />

          <ToolbarButton
            title="Negrito"
            active={Boolean(editor?.isActive('bold'))}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <Bold size={17} />
          </ToolbarButton>

          <ToolbarButton
            title="Itálico"
            active={Boolean(editor?.isActive('italic'))}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <Italic size={17} />
          </ToolbarButton>

          <ToolbarButton
            title="Sublinhado"
            active={Boolean(editor?.isActive('underline'))}
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
          >
            <UnderlineIcon size={17} />
          </ToolbarButton>

          <ToolbarButton
            title="Marca-texto"
            variant="highlight"
            active={Boolean(editor?.isActive('highlight'))}
            onClick={() => editor?.chain().focus().toggleHighlight().run()}
          >
            <Highlighter size={17} />
          </ToolbarButton>

          <span
            aria-hidden="true"
            className="h-5 w-px bg-outline-variant/60 mx-1 shrink-0"
          />

          <ToolbarButton
            title="Lista com marcadores"
            active={Boolean(editor?.isActive('bulletList'))}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          >
            <List size={18} />
          </ToolbarButton>

          <ToolbarButton
            title="Bloco Texto Bíblico"
            variant="verse"
            active={Boolean(editor?.isActive('blockquote'))}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          >
            <BookOpen size={16} className="text-verse" />
            <span className="hidden sm:inline text-verse">Texto bíblico</span>
          </ToolbarButton>

          <div className="flex-1 min-w-2" />

          <ToolbarButton
            title="Desfazer"
            disabled={!editor?.can().undo()}
            onClick={() => editor?.chain().focus().undo().run()}
          >
            <Undo2 size={16} />
          </ToolbarButton>

          <ToolbarButton
            title="Refazer"
            disabled={!editor?.can().redo()}
            onClick={() => editor?.chain().focus().redo().run()}
          >
            <Redo2 size={16} />
          </ToolbarButton>
        </div>

        {/* Folha de Escrita */}
        <div
          onClick={() => {
            if (editor && !editor.isFocused) {
              editor.chain().focus().run();
            }
          }}
          className="talk-editor-prose px-5 py-5 md:px-9 md:py-7 cursor-text"
        >
          <EditorContent editor={editor} />
        </div>
      </section>

      {/* Rodapé discreto com exclusão segura */}
      <footer className="flex items-center justify-between gap-3 px-1 pt-1">
        <p className="m3-body-small text-on-surface-variant">
          Dica: cole direto do Word ou Google Docs — a formatação é limpa
          automaticamente.
        </p>

        {confirmDelete ? (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="h-8 px-3 rounded-full bg-surface-container-high text-on-surface m3-label-medium cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => onDelete(talk)}
              className="h-8 px-3 rounded-full bg-error text-on-error m3-label-medium cursor-pointer"
            >
              Confirmar exclusão
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="h-8 px-3 rounded-full text-on-surface-variant hover:bg-error-container hover:text-on-error-container m3-label-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <Trash2 size={14} />
            <span>Excluir</span>
          </button>
        )}
      </footer>
    </motion.div>
  );
}
