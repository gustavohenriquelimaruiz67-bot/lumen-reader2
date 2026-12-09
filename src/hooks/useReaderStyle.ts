import { useMemo } from 'react';
import type { TextStyle } from 'react-native';
import { useSettings } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

export interface ReaderStyle {
  body: TextStyle;
  heading: TextStyle;
  verseNum: TextStyle;
  quote: TextStyle;
  baseSize: number;
}

/** Text styles for the reader, derived from the user's reading preferences. */
export function useReaderStyle(): ReaderStyle {
  const { fontScale, readingFont, lineSpacing } = useSettings();
  const { colors } = useTheme();
  return useMemo(() => {
    const base = 17 * fontScale;
    const family = fonts[readingFont];
    const lineHeight = Math.round(base * 1.55 * lineSpacing);
    return {
      baseSize: base,
      body: { fontSize: base, lineHeight, fontFamily: family, color: colors.text },
      heading: {
        fontSize: base * 1.25,
        lineHeight: Math.round(base * 1.25 * 1.3),
        fontFamily: fonts.sans,
        fontWeight: '700',
        color: colors.text,
      },
      verseNum: { fontSize: base * 0.62, fontWeight: '700', color: colors.accent, fontFamily: fonts.sans },
      quote: { fontSize: base, lineHeight, fontFamily: family, fontStyle: 'italic', color: colors.textSecondary },
    };
  }, [fontScale, readingFont, lineSpacing, colors]);
}
