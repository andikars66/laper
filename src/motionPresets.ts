import type { Transition } from 'framer-motion';

/**
 * Smart Performance Threshold (ADR-M03):
 * Full row stagger & FLIP layout animations run up to 20 rows;
 * larger batches (30-100+ photos) automatically streamline to keep 60fps.
 */
export const SMART_MOTION_ROW_THRESHOLD = 20;

/**
 * Dramatic Anticipation Beat (ADR-M08):
 * Minimum squeeze + loading bridge duration when morphing from State 0 -> State >= 1.
 */
export const STATE_TRANSITION_ANTICIPATION_MS = 250;

export const macroSpring: Transition = {
  type: 'spring',
  stiffness: 250,
  damping: 26,
  mass: 0.9,
};

export const morphSpring: Transition = {
  type: 'spring',
  stiffness: 230,
  damping: 25,
  mass: 0.85,
};

export const snappySpring: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 32,
};

export const rowSpring: Transition = {
  type: 'spring',
  stiffness: 360,
  damping: 30,
};

export const drawerSpring: Transition = {
  type: 'spring',
  stiffness: 320,
  damping: 32,
};

export const modalSpring: Transition = {
  type: 'spring',
  stiffness: 360,
  damping: 28,
};

export const smoothTween: Transition = {
  duration: 0.22,
  ease: [0.16, 1, 0.3, 1],
};

export const tactileTap = { scale: 0.97 };
