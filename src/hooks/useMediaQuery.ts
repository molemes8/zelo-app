import { useCallback, useSyncExternalStore } from 'react';
import type { MotionProps } from 'motion/react';
import { sheetExitTransition } from '../lib/motion';

/**
 * Breakpoint `md` do Tailwind (tablets em diante).
 */
export const TABLET_UP_QUERY = '(min-width: 768px)';

/**
 * Assina uma media query de forma segura para concorrência (useSyncExternalStore).
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window === 'undefined' || !window.matchMedia) {
        return () => {};
      }
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    [query],
  );

  const getSnapshot = () =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia(query).matches
      : false;

  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

export function useIsTabletUp(): boolean {
  return useMediaQuery(TABLET_UP_QUERY);
}

type SheetPanelMotion = Pick<MotionProps, 'initial' | 'animate' | 'exit'>;

const BOTTOM_SHEET_MOTION: SheetPanelMotion = {
  initial: { y: '100%' },
  animate: { y: 0 },
  exit: { y: '100%', pointerEvents: 'none', transition: sheetExitTransition },
};

const DIALOG_MOTION: SheetPanelMotion = {
  initial: { opacity: 0, scale: 0.94, y: 24 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 12,
    pointerEvents: 'none',
    transition: sheetExitTransition,
  },
};

/**
 * Mobile (< 768px): Bottom Sheet deslizando de baixo.
 * Tablet/Desktop (>= 768px): M3 Dialog centralizado com fade + scale.
 */
export function useSheetPanelMotion(): SheetPanelMotion {
  return useIsTabletUp() ? DIALOG_MOTION : BOTTOM_SHEET_MOTION;
}
