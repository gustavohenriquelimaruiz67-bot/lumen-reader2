// Central design system. Every visual constant of the glass UI lives here.
import { Platform, StyleSheet } from 'react-native';
import type { TextStyle, ViewStyle } from 'react-native';

export type Mode = 'light' | 'dark';

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  huge: 48,
} as const;

export const radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

export const dimensions = {
  headerHeight: 56,
  tabBarHeight: 64,
  tabBarMargin: 12,
  iconButton: 44,
  iconButtonSmall: 36,
  rowMinHeight: 56,
  cardCover: 92,
  maxContentWidth: 760,
  hairline: StyleSheet.hairlineWidth,
  border: 1,
  sheetMaxHeight: 0.86,
  dialogMaxWidth: 420,
} as const;

/** Blur intensity (expo-blur 1..100). */
export const blur = {
  thin: 28,
  regular: 52,
  thick: 78,
} as const;

export const opacity = {
  disabled: 0.4,
  pressed: 0.82,
  scrim: 0.38,
  wallpaper: 1,
} as const;

export const animation = {
  fast: 140,
  normal: 240,
  slow: 420,
  pressScale: 0.97,
  sheetOffset: 40,
} as const;

export const typography: Record<
  | 'largeTitle'
  | 'title'
  | 'headline'
  | 'body'
  | 'callout'
  | 'subhead'
  | 'footnote'
  | 'caption'
  | 'overline',
  TextStyle
> = {
  largeTitle: { fontSize: 32, lineHeight: 38, fontWeight: '700', letterSpacing: -0.4 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.2 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 23, fontWeight: '400' },
  callout: { fontSize: 15, lineHeight: 21, fontWeight: '500' },
  subhead: { fontSize: 14, lineHeight: 19, fontWeight: '400' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  overline: { fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 0.9 },
};

export const fonts = {
  sans: Platform.select({ android: 'sans-serif', default: 'System' }) as string,
  serif: Platform.select({ android: 'serif', default: 'Georgia' }) as string,
};

/** Highlight / note colors (index stored in the database). */
export const markColors = [
  { id: 0, name: 'yellow', light: 'rgba(255,214,10,0.38)', dark: 'rgba(255,214,10,0.30)', solid: '#FFD60A' },
  { id: 1, name: 'green', light: 'rgba(52,199,89,0.34)', dark: 'rgba(52,199,89,0.30)', solid: '#34C759' },
  { id: 2, name: 'blue', light: 'rgba(10,132,255,0.30)', dark: 'rgba(10,132,255,0.34)', solid: '#0A84FF' },
  { id: 3, name: 'pink', light: 'rgba(255,55,95,0.28)', dark: 'rgba(255,55,95,0.32)', solid: '#FF375F' },
  { id: 4, name: 'orange', light: 'rgba(255,149,0,0.34)', dark: 'rgba(255,149,0,0.32)', solid: '#FF9500' },
  { id: 5, name: 'purple', light: 'rgba(175,82,222,0.30)', dark: 'rgba(175,82,222,0.34)', solid: '#AF52DE' },
] as const;

/** Bookmark slot colors (10 slots). */
export const bookmarkColors = [
  '#FF453A', '#FF9F0A', '#FFD60A', '#32D74B', '#63E6E2',
  '#0A84FF', '#5E5CE6', '#BF5AF2', '#FF375F', '#AC8E68',
] as const;

export interface ThemeColors {
  mode: Mode;
  bg: string;
  bgAlt: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentText: string;
  accentSoft: string;
  danger: string;
  success: string;
  warning: string;
  separator: string;
  wallpaper: readonly [string, string, string];
  blobs: readonly [string, string, string];
  /** Glass material parameters. */
  glass: {
    tint: 'light' | 'dark';
    fill: string;
    fillStrong: string;
    fillDense: string;
    fillOpaque: string;
    border: string;
    borderSoft: string;
    highlight: readonly [string, string];
    shadow: string;
    pressed: string;
  };
}

export const lightColors: ThemeColors = {
  mode: 'light',
  bg: '#E9EEFB',
  bgAlt: '#F6F8FF',
  text: '#0E1630',
  textSecondary: 'rgba(14,22,48,0.68)',
  textTertiary: 'rgba(14,22,48,0.46)',
  accent: '#3F5BFF',
  accentText: '#FFFFFF',
  accentSoft: 'rgba(63,91,255,0.16)',
  danger: '#E5334B',
  success: '#1F9D55',
  warning: '#D98200',
  separator: 'rgba(14,22,48,0.10)',
  wallpaper: ['#DCE6FF', '#EFE6FF', '#D9F3F4'],
  blobs: ['#7FA2FF', '#C79BFF', '#7BE0D2'],
  glass: {
    tint: 'light',
    fill: 'rgba(255,255,255,0.40)',
    fillStrong: 'rgba(255,255,255,0.62)',
    fillDense: 'rgba(255,255,255,0.74)',
    fillOpaque: '#F7F9FF',
    border: 'rgba(255,255,255,0.78)',
    borderSoft: 'rgba(255,255,255,0.42)',
    highlight: ['rgba(255,255,255,0.65)', 'rgba(255,255,255,0)'],
    shadow: '#1B2A66',
    pressed: 'rgba(63,91,255,0.12)',
  },
};

export const darkColors: ThemeColors = {
  mode: 'dark',
  bg: '#0B1020',
  bgAlt: '#10172C',
  text: '#F2F5FF',
  textSecondary: 'rgba(242,245,255,0.72)',
  textTertiary: 'rgba(242,245,255,0.48)',
  accent: '#7C93FF',
  accentText: '#0B1020',
  accentSoft: 'rgba(124,147,255,0.22)',
  danger: '#FF6B7D',
  success: '#4CD98A',
  warning: '#FFB454',
  separator: 'rgba(242,245,255,0.12)',
  wallpaper: ['#0B1020', '#171231', '#0A2230'],
  blobs: ['#3550D8', '#7B3FD0', '#14908C'],
  glass: {
    tint: 'dark',
    fill: 'rgba(30,38,70,0.42)',
    fillStrong: 'rgba(30,38,70,0.62)',
    fillDense: 'rgba(24,31,58,0.78)',
    fillOpaque: '#141B33',
    border: 'rgba(255,255,255,0.22)',
    borderSoft: 'rgba(255,255,255,0.10)',
    highlight: ['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)'],
    shadow: '#000000',
    pressed: 'rgba(124,147,255,0.18)',
  },
};

export function shadow(level: 'sm' | 'md' | 'lg', color: string): ViewStyle {
  const map = {
    sm: { elevation: 2, opacity: 0.12, radius: 6, height: 2 },
    md: { elevation: 6, opacity: 0.18, radius: 14, height: 6 },
    lg: { elevation: 12, opacity: 0.26, radius: 26, height: 12 },
  }[level];
  return {
    shadowColor: color,
    shadowOpacity: map.opacity,
    shadowRadius: map.radius,
    shadowOffset: { width: 0, height: map.height },
    elevation: map.elevation,
  };
}

/** Blur strength multiplier used by the "blur strength" setting. */
export const blurScale = { soft: 0.7, normal: 1, strong: 1.25 } as const;
export type BlurStrength = keyof typeof blurScale;
