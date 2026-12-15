import { Platform } from 'react-native';
import { CoordinateSystem } from '../domains/IntegralCalculus';

export const COLORS = {
  // Elevation hierarchy
  bg: '#080D1A',
  surface: '#0F172A',
  surfaceElevated: '#162036',
  surfaceInset: '#060A14',
  border: '#1E293B',
  borderStrong: '#334155',

  // Text (WCAG AA verified >= 4.5:1 against surface/bg)
  text: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  textSubtle: '#8496B0',

  // Brand & Semantic actions (WCAG AA)
  primary: '#38BDF8',
  primaryBg: '#0369A1', // #FFFFFF on #0369A1 = 5.67:1
  onPrimaryBright: '#062033',
  slice: '#FB923C',
  sliceBg: '#C2410C', // #FFFFFF on #C2410C = 5.18:1
  success: '#34D399',
  successBg: '#047857', // #FFFFFF on #047857 = 5.4:1
  warning: '#FBBF24',
  warningBg: '#B45309',
  danger: '#EF4444',
  dangerText: '#FCA5A5',
  purple: '#A78BFA',
  purpleBg: '#6D28D9',
  pink: '#F472B6',

  // Coordinate planes
  planeXY: '#38BDF8',
  planeXZ: '#34D399',
  planeYZ: '#FBBF24',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
};

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
};

export const TOUCH_MIN = 44;

export const MATH_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

export const CATEGORY_LABELS: Record<CoordinateSystem, string> = {
  cartesian: 'Cartesianas',
  cylindrical: 'Cilíndricas',
  spherical: 'Esféricas',
};
