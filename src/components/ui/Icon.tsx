import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  tone?: 'primary' | 'secondary' | 'tertiary' | 'accent' | 'danger' | 'onAccent';
}

export function Icon({ name, size = 22, color, tone = 'primary' }: IconProps) {
  const { colors } = useTheme();
  const c =
    color ??
    {
      primary: colors.text,
      secondary: colors.textSecondary,
      tertiary: colors.textTertiary,
      accent: colors.accent,
      danger: colors.danger,
      onAccent: colors.accentText,
    }[tone];
  return <Ionicons name={name} size={size} color={c} />;
}
