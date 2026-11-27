import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Pause,
  Play,
  RotateCcw,
  Square,
  X,
} from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import type { Talk } from '../../types/database';
import { getTalkTypeMeta, sanitizeTalkHtmlForReader } from './talkUtils';
import './talks.css';

type ReaderTheme = 'ivory' | 'light' | 'dark';

const FONT_SIZE_KEY = 'zelo-talk-reader-font-size';
const READER_THEME_KEY = 'zelo-talk-reader-theme';
const MIN_FONT_SIZE = 16;
const MAX_FONT_SIZE = 28;
const DEFAULT_FONT_SIZE = 20;

const READER_THEMES: {
  value: ReaderTheme;
  label: string;
  swatchBg: string;
  swatchBorder: string;
}[] = [
  {
    value: 'ivory',
    label: 'Marfim',
    swatchBg: '#F5F2EB',
    swatchBorder: '#C7BEA9',
  },
  {
    value: 'light',
    label: 'Claro',
    swatchBg: '#FFFFFF',
    swatchBorder: '#CBD0C8',
  },
  {
    value: 'dark',
    label: 'Escuro',
    swatchBg: '#0B1522',
    swatchBorder: '#3A587B',
  },
];

interface TalkReaderModalProps {
  talk: Talk | null;
  onClose: () => void;
}

function readStoredFontSize(): number {
  try {
    const raw = localStorage.getItem(FONT_SIZE_KEY);
    if (!raw) return DEFAULT_FONT_SIZE;
    const parsed = Number.parseInt(raw, 10);
    if (Number.isFinite(parsed)) {
      return Math.max(MIN_FONT_SIZE, Math.min(MAX_FONT_SIZE, parsed));
    }
  } catch {
    // Ignore storage error
  }
  return DEFAULT_FONT_SIZE;
}

function readStoredTheme(): ReaderTheme {
  try {
    const raw = localStorage.getItem(READER_THEME_KEY);
    if (raw === 'ivory' || raw === 'light' || raw === 'dark') {
      return raw;
    }
  } catch {
    // Ignore storage error
  }
  return 'ivory';
}

function formatPodiumClock(remainingSeconds: number): string {
  const isOvertime = remainingSeconds < 0;
  const absSeconds = Math.abs(remainingSeconds);
  const mins = Math.floor(absSeconds / 60);
  const secs = absSeconds % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return isOvertime ? `+${formatted}` : formatted;
}

export function TalkReaderModal({ talk, onClose }: TalkReaderModalProps) {
  const isOpen = Boolean(talk);
  useBodyScrollLock(isOpen);

  const [fontSize, setFontSize] = useState<number>(readStoredFontSize);
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>(readStoredTheme);
  const [manualCols, setManualCols] = useState<1 | 2 | null>(null);
  const [hudVisible, setHudVisible] = useState<boolean>(true);

  // Medições da área útil de leitura (W e H) via ResizeObserver
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState<{
    width: number;
    height: number;
  }>({ width: 0, height: 0 });

  const [pageIndex, setPageIndex] = useState(0);
  const [totalSpreads, setTotalSpreads] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Cronômetro regressivo de tribuna
  const totalDurationSeconds = Math.max(60, (talk?.duration_minutes ?? 30) * 60);
  const [remainingMs, setRemainingMs] = useState(totalDurationSeconds * 1000);
  const [timerRunning, setTimerRunning] = useState(false);
  const timerAnchorRef = useRef<{ startedAt: number; baseRemainingMs: number } | null>(
    null,
  );

  // Reset de página e cronômetro quando abre um discurso
  useEffect(() => {
    if (!talk) return;
    const initialMs = Math.max(60, (talk.duration_minutes || 30) * 60) * 1000;
    setPageIndex(0);
    setManualCols(null);
    setHudVisible(true);
    setTimerRunning(false);
    timerAnchorRef.current = null;
    setRemainingMs(initialMs);
  }, [talk?.id, talk?.duration_minutes]);

  // Persistência de preferências de palco
  useEffect(() => {
    try {
      localStorage.setItem(FONT_SIZE_KEY, String(fontSize));
    } catch {
      // Ignore storage error
    }
  }, [fontSize]);

  useEffect(() => {
    try {
      localStorage.setItem(READER_THEME_KEY, readerTheme);
    } catch {
      // Ignore storage error
    }
  }, [readerTheme]);

  // Screen Wake Lock API (mantém tela acesa na tribuna)
  useEffect(() => {
    if (
      !isOpen ||
      typeof navigator === 'undefined' ||
      !('wakeLock' in navigator) ||
      !navigator.wakeLock
    ) {
      return;
    }

    let sentinel: WakeLockSentinel | null = null;
    let active = true;

    const acquireWakeLock = async () => {
      try {
        if (!active || document.visibilityState !== 'visible') return;
        sentinel = await navigator.wakeLock.request('screen');
      } catch {
        // Fallback silencioso caso o navegador bloqueie ou não suporte
      }
    };

    void acquireWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void acquireWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinel && !sentinel.released) {
        void sentinel.release().catch(() => {});
      }
    };
  }, [isOpen]);

  // Tick preciso do cronômetro regressivo baseado em Date.now()
  useEffect(() => {
    if (!timerRunning || !timerAnchorRef.current) return;

    const tick = () => {
      const anchor = timerAnchorRef.current;
      if (!anchor) return;
      const elapsed = Date.now() - anchor.startedAt;
      setRemainingMs(anchor.baseRemainingMs - elapsed);
    };

    tick();
    const intervalId = window.setInterval(tick, 250);
    return () => window.clearInterval(intervalId);
  }, [timerRunning]);

  const handleToggleTimer = () => {
    if (timerRunning) {
      if (timerAnchorRef.current) {
        const elapsed = Date.now() - timerAnchorRef.current.startedAt;
        setRemainingMs(timerAnchorRef.current.baseRemainingMs - elapsed);
      }
      timerAnchorRef.current = null;
      setTimerRunning(false);
    } else {
      timerAnchorRef.current = {
        startedAt: Date.now(),
        baseRemainingMs: remainingMs,
      };
      setTimerRunning(true);
    }
  };

  const handleResetTimer = () => {
    setTimerRunning(false);
    timerAnchorRef.current = null;
    setRemainingMs(totalDurationSeconds * 1000);
  };

  // ResizeObserver medindo a área útil W e H
  useEffect(() => {
    if (!isOpen) return;
    const el = viewportRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      const nextW = Math.floor(rect.width);
      const nextH = Math.floor(rect.height);
      setViewportSize((prev) =>
        prev.width === nextW && prev.height === nextH
          ? prev
          : { width: nextW, height: nextH },
      );
    };

    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => measure());
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [isOpen]);

  const W = viewportSize.width;
  const H = viewportSize.height;
  const autoCols: 1 | 2 = W >= 820 ? 2 : 1;
  const colsPerSpread: 1 | 2 = manualCols ?? autoCols;
  const gap = colsPerSpread === 2 ? 48 : 32;
  const columnWidth =
    W > 0 ? (W - (colsPerSpread - 1) * gap) / colsPerSpread : 300;

  const cleanHtml = useMemo(
    () => sanitizeTalkHtmlForReader(talk?.content_html ?? ''),
    [talk?.content_html],
  );

  // Recalcula totalSpreads e faz clamp do pageIndex ao redimensionar/mudar fonte/colunas
  const recalculateSpreads = useCallback(() => {
    const innerEl = innerRef.current;
    if (!innerEl || W <= 0 || H <= 0) return;

    const scrollW = innerEl.scrollWidth;
    const computedSpreads = Math.max(
      1,
      Math.ceil((scrollW - 2 + gap) / (W + gap)),
    );

    const singleColStride = columnWidth + gap;
    const computedPages =
      singleColStride > 0
        ? Math.max(1, Math.ceil((scrollW - 2 + gap) / singleColStride))
        : computedSpreads;

    setTotalSpreads(computedSpreads);
    setTotalPages(computedPages);
    setPageIndex((prev) => Math.max(0, Math.min(prev, computedSpreads - 1)));
  }, [W, H, gap, columnWidth]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    recalculateSpreads();

    // Segundo frame garante medição após reflow de fontes e multi-column em Safari/WebKit
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      recalculateSpreads();
      raf2 = window.requestAnimationFrame(() => {
        recalculateSpreads();
      });
    });

    if (typeof document !== 'undefined' && 'fonts' in document) {
      void document.fonts.ready.then(() => {
        recalculateSpreads();
      });
    }

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [isOpen, recalculateSpreads, fontSize, colsPerSpread, cleanHtml]);

  const goPrev = useCallback(() => {
    setPageIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const goNext = useCallback(() => {
    setPageIndex((prev) => Math.min(totalSpreads - 1, prev + 1));
  }, [totalSpreads]);

  // Atalhos de teclado: ArrowLeft / ArrowRight / Space / Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        goNext();
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goPrev();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, goNext, goPrev]);

  // Gestos de Toque (25% esq / 50% centro / 25% dir) + Swipe horizontal (>= 40px)
  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startedAt: number;
  } | null>(null);

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, a, [data-reader-hud]')) {
      return;
    }

    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startedAt: Date.now(),
    };
  };

  const handleStagePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const start = gestureRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    gestureRef.current = null;

    const dx = e.clientX - start.startX;
    const dy = e.clientY - start.startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    // Swipe horizontal explícito (>= 40px)
    if (absX >= 40 && absX > absY * 1.2) {
      if (dx < 0) {
        goNext();
      } else {
        goPrev();
      }
      return;
    }

    // Toque limpo na tela (zonas 25% / 50% / 25%)
    if (absX < 14 && absY < 14 && Date.now() - start.startedAt < 450) {
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = (e.clientX - rect.left) / rect.width;

      if (ratio < 0.25) {
        goPrev();
      } else if (ratio > 0.75) {
        goNext();
      } else {
        setHudVisible((v) => !v);
      }
    }
  };

  const handleStagePointerCancel = () => {
    gestureRef.current = null;
  };

  if (!talk) return null;

  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const isOvertime = remainingSeconds < 0;
  const isLastFiveMinutes = !isOvertime && remainingSeconds <= 300;
  const timerColor = isOvertime
    ? 'var(--alert)'
    : isLastFiveMinutes
      ? 'var(--accent)'
      : 'var(--reader-text)';

  const pageLabel = (() => {
    if (colsPerSpread === 2) {
      const leftPage = pageIndex * 2 + 1;
      const rightPage = Math.min(totalPages, leftPage + 1);
      if (rightPage > leftPage) {
        return `Páginas ${leftPage}–${rightPage} de ${totalPages}`;
      }
      return `Página ${leftPage} de ${totalPages}`;
    }
    return `Página ${pageIndex + 1} de ${totalSpreads}`;
  })();

  const typeMeta = getTalkTypeMeta(talk.talk_type);
  const translateX = pageIndex * (W + gap);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Modo Livro: ${talk.title}`}
      data-reader-theme={readerTheme}
      className="talk-reader-shell fixed inset-0 z-[70] flex flex-col select-none overflow-hidden transition-colors duration-200"
      style={{
        backgroundColor: 'var(--reader-bg)',
        color: 'var(--reader-text)',
      }}
    >
      {/* Barra Superior (HUD minimalista de tribuna) */}
      <header
        data-reader-hud
        className={`fixed top-0 inset-x-0 z-30 border-b backdrop-blur-md transition-all duration-200 pt-safe ${
          hudVisible
            ? 'translate-y-0 opacity-100'
            : '-translate-y-full opacity-0 pointer-events-none'
        }`}
        style={{
          backgroundColor: 'var(--reader-hud-bg)',
          borderColor: 'var(--reader-border)',
        }}
      >
        <div className="max-w-[1440px] mx-auto min-h-14 px-3 md:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
          {/* Esquerda: Fechar + Título */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar Modo Livro"
              className="h-9 px-3 rounded-full inline-flex items-center gap-1.5 m3-label-large transition-opacity hover:opacity-80 cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--reader-surface)',
                color: 'var(--reader-text)',
              }}
            >
              <X size={17} />
              <span className="hidden sm:inline">Sair</span>
            </button>

            <div className="min-w-0 hidden lg:block">
              <p className="m3-title-small truncate max-w-[260px]">
                {talk.title}
              </p>
            </div>
          </div>

          {/* Centro: Cronômetro Regressivo de Tribuna */}
          <div
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border"
            style={{
              backgroundColor: 'var(--reader-surface)',
              borderColor: isOvertime
                ? 'var(--alert)'
                : isLastFiveMinutes
                  ? 'var(--accent)'
                  : 'var(--reader-border)',
            }}
          >
            <button
              type="button"
              onClick={handleToggleTimer}
              aria-label={
                timerRunning ? 'Pausar cronômetro' : 'Iniciar cronômetro'
              }
              title={timerRunning ? 'Pausar' : 'Iniciar'}
              className="h-7 w-7 rounded-full inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80"
              style={{
                backgroundColor: timerRunning
                  ? 'var(--reader-bg)'
                  : 'var(--primary)',
                color: timerRunning ? 'var(--reader-text)' : '#ffffff',
              }}
            >
              {timerRunning ? <Pause size={14} /> : <Play size={14} />}
            </button>

            <span
              className="m3-title-medium tabular-nums px-1.5 tracking-tight transition-colors duration-300"
              style={{ color: timerColor }}
            >
              {formatPodiumClock(remainingSeconds)}
            </span>

            <button
              type="button"
              onClick={handleResetTimer}
              aria-label="Reiniciar cronômetro"
              title="Reiniciar"
              className="h-7 w-7 rounded-full inline-flex items-center justify-center cursor-pointer opacity-75 hover:opacity-100 transition-opacity"
              style={{ color: 'var(--reader-muted)' }}
            >
              <RotateCcw size={14} />
            </button>
          </div>

          {/* Direita: Controles de Conforto Visual (Fonte, Colunas, Tema) */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Tamanho da fonte A- / A+ */}
            <div
              className="flex items-center rounded-full p-0.5 border"
              style={{
                backgroundColor: 'var(--reader-surface)',
                borderColor: 'var(--reader-border)',
              }}
            >
              <button
                type="button"
                onClick={() =>
                  setFontSize((s) => Math.max(MIN_FONT_SIZE, s - 2))
                }
                disabled={fontSize <= MIN_FONT_SIZE}
                aria-label="Diminuir fonte"
                className="h-7 px-2 rounded-full m3-label-medium cursor-pointer disabled:opacity-35"
              >
                A-
              </button>
              <span
                className="m3-label-small tabular-nums px-1"
                style={{ color: 'var(--reader-muted)' }}
              >
                {fontSize}
              </span>
              <button
                type="button"
                onClick={() =>
                  setFontSize((s) => Math.min(MAX_FONT_SIZE, s + 2))
                }
                disabled={fontSize >= MAX_FONT_SIZE}
                aria-label="Aumentar fonte"
                className="h-7 px-2 rounded-full m3-label-medium cursor-pointer disabled:opacity-35"
              >
                A+
              </button>
            </div>

            {/* Alternar 1 pág / 2 págs */}
            <button
              type="button"
              onClick={() => setManualCols(colsPerSpread === 2 ? 1 : 2)}
              title={
                colsPerSpread === 2
                  ? 'Alternar para 1 página'
                  : 'Alternar para 2 páginas (Livro)'
              }
              aria-label={
                colsPerSpread === 2
                  ? 'Alternar para 1 página'
                  : 'Alternar para 2 páginas'
              }
              className="h-8 px-2.5 rounded-full border inline-flex items-center gap-1.5 m3-label-medium cursor-pointer transition-opacity hover:opacity-85"
              style={{
                backgroundColor: 'var(--reader-surface)',
                borderColor: 'var(--reader-border)',
              }}
            >
              {colsPerSpread === 2 ? (
                <>
                  <Columns2 size={15} />
                  <span>2 págs</span>
                </>
              ) : (
                <>
                  <Square size={14} />
                  <span>1 pág</span>
                </>
              )}
            </button>

            {/* 3 temas rápidos de papel */}
            <div
              role="group"
              aria-label="Tema de papel do leitor"
              className="flex items-center gap-1 p-1 rounded-full border"
              style={{
                backgroundColor: 'var(--reader-surface)',
                borderColor: 'var(--reader-border)',
              }}
            >
              {READER_THEMES.map((item) => {
                const selected = readerTheme === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setReaderTheme(item.value)}
                    title={`Papel ${item.label}`}
                    aria-label={`Tema ${item.label}`}
                    aria-pressed={selected}
                    className={`h-6 w-6 rounded-full cursor-pointer transition-transform ${
                      selected
                        ? 'ring-2 ring-primary ring-offset-1 scale-105'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      backgroundColor: item.swatchBg,
                      border: `1.5px solid ${item.swatchBorder}`,
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Pílula ultradiscreta do cronômetro quando o HUD está oculto e o relógio está ativo */}
      {!hudVisible && (timerRunning || isOvertime) && (
        <div
          aria-hidden="true"
          className="fixed top-[max(0.75rem,env(safe-area-inset-top,0px))] right-4 z-20 px-2.5 py-0.5 rounded-full m3-label-medium tabular-nums pointer-events-none opacity-80"
          style={{
            backgroundColor: 'var(--reader-surface)',
            color: timerColor,
            border: `1px solid ${
              isOvertime
                ? 'var(--alert)'
                : isLastFiveMinutes
                  ? 'var(--accent)'
                  : 'var(--reader-border)'
            }`,
          }}
        >
          {formatPodiumClock(remainingSeconds)}
        </div>
      )}

      {/* Palco de Leitura Paginada (Toque 25% / 50% / 25% + Swipe horizontal) */}
      <div
        onPointerDown={handleStagePointerDown}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerCancel}
        className="flex-1 min-h-0 w-full relative flex items-stretch justify-center px-5 py-6 md:px-12 md:py-9 touch-none"
      >
        {/* Divisor central vertical sutil (dobra de livro) no modo 2 colunas */}
        {colsPerSpread === 2 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-8 left-1/2 -translate-x-1/2 w-px z-10"
            style={{
              background:
                'linear-gradient(to bottom, transparent, var(--reader-fold) 12%, var(--reader-fold) 88%, transparent)',
            }}
          />
        )}

        {/* Viewport medido pelo ResizeObserver */}
        <div
          ref={viewportRef}
          className="w-full max-w-[1280px] h-full overflow-hidden relative"
        >
          {W > 0 && H > 0 && (
            <div
              ref={innerRef}
              className="talk-reader-content will-change-transform"
              style={{
                width: `${W}px`,
                height: `${H}px`,
                columnGap: `${gap}px`,
                columnWidth: `${columnWidth}px`,
                columnFill: 'auto',
                fontSize: `${fontSize}px`,
                transform: `translate3d(-${translateX}px, 0, 0)`,
                transition: 'transform 280ms cubic-bezier(0.2, 0, 0, 1)',
              }}
            >
              {/* Cabeçalho editorial do discurso no topo da página 1 */}
              <div
                className="mb-4 pb-3 border-b"
                style={{
                  borderColor: 'var(--reader-border)',
                  breakInside: 'avoid',
                  pageBreakInside: 'avoid',
                }}
              >
                <div
                  className="flex items-center gap-2 text-[0.72em] font-semibold uppercase tracking-wider mb-1"
                  style={{ color: 'var(--reader-muted)' }}
                >
                  <span>{typeMeta.label}</span>
                  <span>•</span>
                  <span>{talk.duration_minutes} min</span>
                </div>
                <h1
                  className="font-bold leading-tight tracking-tight"
                  style={{
                    fontSize: '1.45em',
                    color: 'var(--reader-heading)',
                  }}
                >
                  {talk.title}
                </h1>
                {talk.theme && (
                  <p
                    className="mt-1.5 leading-snug"
                    style={{
                      fontSize: '0.88em',
                      color: 'var(--reader-muted)',
                      marginBottom: 0,
                    }}
                  >
                    {talk.theme}
                  </p>
                )}
              </div>

              {cleanHtml ? (
                <div dangerouslySetInnerHTML={{ __html: cleanHtml }} />
              ) : (
                <div
                  className="flex flex-col items-center justify-center text-center py-12 gap-2"
                  style={{ color: 'var(--reader-muted)' }}
                >
                  <BookOpen size={28} className="opacity-50" />
                  <p style={{ fontSize: '0.9em' }}>
                    Este discurso ainda não possui texto. Toque em Sair para
                    editar.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Barra Inferior (Paginação + Slider + Botões < e >) */}
      <footer
        data-reader-hud
        className={`fixed bottom-0 inset-x-0 z-30 border-t backdrop-blur-md transition-all duration-200 pb-safe ${
          hudVisible
            ? 'translate-y-0 opacity-100'
            : 'translate-y-full opacity-0 pointer-events-none'
        }`}
        style={{
          backgroundColor: 'var(--reader-hud-bg)',
          borderColor: 'var(--reader-border)',
        }}
      >
        <div className="max-w-[920px] mx-auto h-14 px-4 md:px-6 flex items-center gap-3">
          <button
            type="button"
            onClick={goPrev}
            disabled={pageIndex <= 0}
            aria-label="Página anterior"
            className="h-9 w-9 rounded-full inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80 disabled:opacity-25 disabled:cursor-not-allowed shrink-0"
            style={{
              backgroundColor: 'var(--reader-surface)',
              color: 'var(--reader-text)',
            }}
          >
            <ChevronLeft size={20} />
          </button>

          <div className="flex-1 flex flex-col items-center gap-1 min-w-0">
            <div className="w-full flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={Math.max(0, totalSpreads - 1)}
                step={1}
                value={pageIndex}
                disabled={totalSpreads <= 1}
                onChange={(e) => setPageIndex(Number(e.target.value))}
                aria-label="Navegar entre páginas do discurso"
                className="talk-reader-slider flex-1 w-full"
              />
            </div>
            <span
              className="m3-label-small tabular-nums"
              style={{ color: 'var(--reader-muted)' }}
            >
              {pageLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={goNext}
            disabled={pageIndex >= totalSpreads - 1}
            aria-label="Próxima página"
            className="h-9 w-9 rounded-full inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80 disabled:opacity-25 disabled:cursor-not-allowed shrink-0"
            style={{
              backgroundColor: 'var(--reader-surface)',
              color: 'var(--reader-text)',
            }}
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </footer>
    </div>
  );
}
