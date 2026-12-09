import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { GestureResponderEvent, StyleProp, ViewStyle } from 'react-native';
import { GlassSurface } from './GlassSurface';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { dimensions, radius as R, spacing } from '@/theme/tokens';

export type GlassButtonVariant = 'glass' | 'primary' | 'danger' | 'plain';
export type GlassButtonSize = 'sm' | 'md' | 'lg';

export interface GlassButtonProps {
  title?: string;
  icon?: IconName;
  iconRight?: IconName;
  onPress?: (e: GestureResponderEvent) => void;
  onLongPress?: (e: GestureResponderEvent) => void;
  variant?: GlassButtonVariant;
  size?: GlassButtonSize;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const HEIGHT: Record<GlassButtonSize, number> = { sm: 36, md: 46, lg: 54 };

export function GlassButton({
  title,
  icon,
  iconRight,
  onPress,
  onLongPress,
  variant = 'glass',
  size = 'md',
  loading,
  disabled,
  fullWidth,
  style,
  accessibilityLabel,
}: GlassButtonProps) {
  const { colors } = useTheme();
  const isPrimary = variant === 'primary';
  const isDanger = variant === 'danger';

  const tint = isPrimary ? colors.accent : isDanger ? colors.danger : undefined;
  const fgTone = isPrimary ? 'onAccent' : isDanger ? 'danger' : variant === 'plain' ? 'accent' : 'primary';
  const fgColor = isPrimary ? colors.accentText : isDanger ? colors.danger : variant === 'plain' ? colors.accent : colors.text;
  const iconSize = size === 'sm' ? 18 : 20;

  const content = (
    <View style={[styles.row, { minHeight: HEIGHT[size], paddingHorizontal: size === 'sm' ? spacing.md : spacing.lg }]}>
      {loading ? (
        <ActivityIndicator color={fgColor} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={iconSize} color={fgColor} /> : null}
          {title ? (
            <Text variant={size === 'sm' ? 'footnote' : 'callout'} tone={fgTone} weight="600" numberOfLines={1}>
              {title}
            </Text>
          ) : null}
          {iconRight ? <Icon name={iconRight} size={iconSize} color={fgColor} /> : null}
        </>
      )}
    </View>
  );

  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled || loading}
      haptic
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={[fullWidth ? { alignSelf: 'stretch' } : { alignSelf: 'flex-start' }, style]}
    >
      {variant === 'plain' ? (
        <View style={{ borderRadius: R.pill }}>{content}</View>
      ) : (
        <GlassSurface
          radius={R.pill}
          level="thin"
          fill={isPrimary ? 'strong' : 'soft'}
          tint={isPrimary ? colors.accent : isDanger ? colors.danger + '2E' : undefined}
          elevation={isPrimary ? 'sm' : 'none'}
          highlight={!isPrimary}
        >
          {content}
        </GlassSurface>
      )}
    </PressableScale>
  );
}

export interface GlassIconButtonProps {
  icon: IconName;
  onPress?: (e: GestureResponderEvent) => void;
  onLongPress?: (e: GestureResponderEvent) => void;
  accessibilityLabel: string;
  size?: number;
  active?: boolean;
  disabled?: boolean;
  /** Draw without glass background (for use inside other glass surfaces). */
  bare?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function GlassIconButton({
  icon,
  onPress,
  onLongPress,
  accessibilityLabel,
  size = dimensions.iconButton,
  active,
  disabled,
  bare,
  style,
}: GlassIconButtonProps) {
  const { colors } = useTheme();
  const inner = (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={Math.round(size * 0.5)} color={active ? colors.accent : colors.text} />
    </View>
  );
  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      haptic
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      style={style}
    >
      {bare ? (
        <View style={{ borderRadius: size / 2, backgroundColor: active ? colors.accentSoft : 'transparent' }}>{inner}</View>
      ) : (
        <GlassSurface radius={size / 2} level="thin" tint={active ? colors.accentSoft : undefined}>
          {inner}
        </GlassSurface>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
});
