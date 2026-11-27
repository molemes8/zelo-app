import { useEffect } from 'react';

let activeLocks = 0;

function clearBodyLockStyles() {
  if (typeof document === 'undefined') return;

  const { body, documentElement } = document;
  body.style.overflow = '';
  body.style.overscrollBehavior = '';
  body.style.pointerEvents = '';
  body.style.touchAction = '';

  documentElement.style.overflow = '';
  documentElement.style.overscrollBehavior = '';
  documentElement.style.pointerEvents = '';
  documentElement.style.touchAction = '';
}

/**
 * Safety net to force-clear all scroll locks (e.g., on route navigation).
 */
export function resetBodyScrollLock() {
  activeLocks = 0;
  clearBodyLockStyles();
}

/**
 * Reference-counted body scroll lock safe for overlapping sheets on iOS Safari PWA.
 * Never sets `position: fixed` or `pointer-events: none` on `document.body`.
 */
export function useBodyScrollLock(isLocked: boolean) {
  useEffect(() => {
    if (!isLocked || typeof document === 'undefined') return;

    activeLocks += 1;
    if (activeLocks === 1) {
      document.body.style.overflow = 'hidden';
    }

    return () => {
      activeLocks = Math.max(0, activeLocks - 1);
      if (activeLocks === 0) {
        clearBodyLockStyles();
      }
    };
  }, [isLocked]);
}
