import React from 'react';
import { View } from 'react-native';
import type { GestureResponderEvent, StyleProp, ViewStyle } from 'react-native';
import { GlassSurface } from './GlassSurface';
import type { GlassSurfaceProps } from './GlassSurface';
import { PressableScale } from '@/components/ui/PressableScale';
import { radius as R, spacing } from '@/theme/tokens';

export interface GlassCardProps extends Omit<GlassSurfaceProps, 'children' | 'style'> {
  children?: React.ReactNode;
  onPress?: (e: GestureResponderEvent) => void;
  onLongPress?: (e: GestureResponderEvent) => void;
  padding?: number;
  style?: StyleProp<ViewStyle>;
  /** Style of the inner content wrapper. */
  contentStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function GlassCard({
  children,
  onPress,
  onLongPress,
  padding = spacing.lg,
  style,
  contentStyle,
  accessibilityLabel,
  radius = R.lg,
  elevation = 'sm',
  ...surface
}: GlassCardProps) {
  const body = (
    <GlassSurface radius={radius} elevation={elevation} {...surface} style={style}>
      <View style={[{ padding }, contentStyle]}>{children}</View>
    </GlassSurface>
  );
  if (!onPress && !onLongPress) return body;
  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      {body}
    </PressableScale>
  );
}
