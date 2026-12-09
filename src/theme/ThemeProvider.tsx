import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { darkColors, lightColors, blur, blurScale } from './tokens';
import type { ThemeColors } from './tokens';
import { useSettings } from '@/store/settings';

export interface Theme {
  colors: ThemeColors;
  isDark: boolean;
  /** Accessibility: replace blur and translucency with solid fills. */
  reduceTransparency: boolean;
  /** Scaled blur intensities (user preference). */
  blur: { thin: number; regular: number; thick: number };
}

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const settings = useSettings();

  const theme = useMemo<Theme>(() => {
    const mode = settings.theme === 'system' ? (system === 'light' ? 'light' : 'dark') : settings.theme;
    const k = blurScale[settings.blurStrength];
    const clamp = (n: number) => Math.max(1, Math.min(100, Math.round(n * k)));
    return {
      colors: mode === 'light' ? lightColors : darkColors,
      isDark: mode === 'dark',
      reduceTransparency: settings.reduceTransparency,
      blur: { thin: clamp(blur.thin), regular: clamp(blur.regular), thick: clamp(blur.thick) },
    };
  }, [settings.theme, settings.blurStrength, settings.reduceTransparency, system]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const t = useContext(ThemeContext);
  if (!t) throw new Error('useTheme must be used inside <ThemeProvider>');
  return t;
}
