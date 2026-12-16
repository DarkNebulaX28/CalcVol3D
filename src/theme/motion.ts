import { Easing } from 'react-native-reanimated';

export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
export const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);

export const DURATION = {
  press: 110,
  micro: 160,
  indicator: 220,
  enter: 240,
  exit: 180,
} as const;

export const SPRING_SETTLE = {
  duration: 320,
  dampingRatio: 1,
} as const;

export const SPRING_SNAP = {
  duration: 300,
  dampingRatio: 0.85,
} as const;
