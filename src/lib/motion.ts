import type { Transition } from 'motion/react';

/**
 * Material 3 Expressive Spring Presets
 */
export const expressiveFastSpatial: Transition = {
  type: 'spring',
  stiffness: 800,
  damping: 32,
  mass: 1,
};

export const expressiveDefaultSpatial: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 28,
  mass: 1,
};

export const standardFastEffects: Transition = {
  type: 'spring',
  stiffness: 1200,
  damping: 60,
  mass: 1,
};

/**
 * Deterministic short exit transitions for Bottom Sheets & Backdrops
 * (prevents spring stalls in AnimatePresence on iOS Safari PWA).
 */
export const sheetExitTransition: Transition = {
  duration: 0.2,
  ease: [0.2, 0, 0, 1],
};

export const backdropExitTransition: Transition = {
  duration: 0.18,
  ease: [0.2, 0, 0, 1],
};
