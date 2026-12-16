import { Platform } from 'react-native';
import { CoordinateSystem } from '../domains/IntegralCalculus';

export const COLORS = {
  // Elevation hierarchy (Obsidian Precision Lab)
  bg: '#060913',
  surface: '#0D1322',
  surfaceElevated: '#141D32',
  surfaceFloating: '#1A2642',
  surfaceInset: '#070B14',

  // Hairlines & specular borders
  border: 'rgba(148, 163, 184, 0.14)',
  borderStrong: 'rgba(148, 163, 184, 0.26)',
  borderFocus: 'rgba(56, 189, 248, 0.65)',
  specular: 'rgba(255, 255, 255, 0.07)',
  glass: 'rgba(10, 15, 28, 0.80)',
  glassStrong: 'rgba(13, 19, 34, 0.92)',
  scrim: 'rgba(3, 6, 14, 0.76)',

  // Text (WCAG AA verified >= 4.5:1 against surface/bg)
  text: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  textSubtle: '#7E90AC',

  // Brand & Semantic actions (WCAG AA)
  primary: '#38BDF8',
  primaryBg: '#0284C7',
  primarySoft: 'rgba(56, 189, 248, 0.14)',
  primaryBorder: 'rgba(56, 189, 248, 0.38)',
  onPrimaryBright: '#062033',

  slice: '#FB923C',
  sliceBg: '#C2410C',
  sliceSoft: 'rgba(251, 146, 60, 0.15)',
  sliceBorder: 'rgba(251, 146, 60, 0.42)',

  success: '#34D399',
  successBg: '#047857',
  successSoft: 'rgba(52, 211, 153, 0.14)',
  successBorder: 'rgba(52, 211, 153, 0.38)',

  warning: '#FBBF24',
  warningBg: '#B45309',
  warningSoft: 'rgba(251, 191, 36, 0.14)',
  warningBorder: 'rgba(251, 191, 36, 0.40)',

  danger: '#F87171',
  dangerBg: '#B91C1C',
  dangerText: '#FCA5A5',
  dangerSoft: 'rgba(248, 113, 113, 0.14)',
  dangerBorder: 'rgba(248, 113, 113, 0.40)',

  purple: '#A78BFA',
  purpleBg: '#6D28D9',
  purpleSoft: 'rgba(167, 139, 250, 0.15)',
  purpleBorder: 'rgba(167, 139, 250, 0.40)',

  pink: '#F472B6',

  // Coordinate axes & planes
  axisX: '#F87171',
  axisY: '#34D399',
  axisZ: '#38BDF8',
  planeXY: '#38BDF8',
  planeXZ: '#34D399',
  planeYZ: '#FBBF24',
} as const;

export const SPACING = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const RADII = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  pill: 999,
} as const;

export const ICON_SIZE = {
  xs: 14,
  sm: 16,
  md: 18,
  lg: 20,
  xl: 24,
} as const;

export const TOUCH_MIN = 44;

export const MATH_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

export const TYPOGRAPHY = {
  title: {
    fontSize: 18,
    fontWeight: '800' as const,
    letterSpacing: -0.3,
    lineHeight: 24,
    color: COLORS.text,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
    lineHeight: 20,
    color: COLORS.text,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '700' as const,
    letterSpacing: 0.7,
    lineHeight: 15,
    textTransform: 'uppercase' as const,
    color: COLORS.textMuted,
  },
  body: {
    fontSize: 13.5,
    fontWeight: '500' as const,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  bodySmall: {
    fontSize: 12.5,
    fontWeight: '500' as const,
    lineHeight: 18,
    color: COLORS.textMuted,
  },
  caption: {
    fontSize: 11.5,
    fontWeight: '600' as const,
    lineHeight: 16,
    color: COLORS.textSubtle,
  },
  math: {
    fontSize: 14,
    fontWeight: '600' as const,
    fontFamily: MATH_FONT,
    color: COLORS.text,
  },
  mathLarge: {
    fontSize: 16,
    fontWeight: '700' as const,
    fontFamily: MATH_FONT,
    color: COLORS.text,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '800' as const,
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
    color: COLORS.text,
  },
};

export const CATEGORY_LABELS: Record<CoordinateSystem, string> = {
  cartesian: 'Cartesianas',
  cylindrical: 'Cilíndricas',
  spherical: 'Esféricas',
};
