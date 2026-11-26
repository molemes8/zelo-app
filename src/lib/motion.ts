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
