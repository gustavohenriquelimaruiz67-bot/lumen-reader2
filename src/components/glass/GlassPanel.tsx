import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { GestureResponderEvent, StyleProp, ViewStyle } from 'react-native';
import { GlassSurface } from './GlassSurface';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { GlassSwitch } from './GlassSwitch';
import { useTheme } from '@/theme/ThemeProvider';
import { dimensions, radius as R, spacing } from '@/theme/tokens';

export interface GlassPanelProps {
  title?: string;
  footer?: string;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Grouped container for rows (settings-style). Rows are separated by hairlines. */
export function GlassPanel({ title, footer, children, style }: GlassPanelProps) {
  const items = React.Children.toArray(children).filter(Boolean);
  const { colors } = useTheme();
  return (
    <View style={[{ gap: spacing.sm }, style]}>
      {title ? (
        <Text variant="overline" tone="tertiary" style={{ paddingHorizontal: spacing.lg }}>
          {title.toUpperCase()}
        </Text>
      ) : null}
      <GlassSurface radius={R.lg} fill="soft" elevation="sm">
        {items.map((child, i) => (
          <View key={i}>
            {child}
            {i < items.length - 1 ? (
              <View style={{ height: dimensions.hairline, backgroundColor: colors.separator, marginLeft: spacing.lg }} />
            ) : null}
          </View>
        ))}
      </GlassSurface>
      {footer ? (
        <Text variant="footnote" tone="tertiary" style={{ paddingHorizontal: spacing.lg }}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

export interface GlassListRowProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  iconColor?: string;
  /** Right-aligned value text. */
  value?: string;
  /** Show a chevron (navigates). */
  chevron?: boolean;
  /** Renders a switch; the row toggles it. */
  switchValue?: boolean;
  onSwitch?: (v: boolean) => void;
  /** Custom right element. */
  right?: React.ReactNode;
  /** Custom left element (replaces the icon). */
  left?: React.ReactNode;
  destructive?: boolean;
  selected?: boolean;
  disabled?: boolean;
  onPress?: (e: GestureResponderEvent) => void;
  onLongPress?: (e: GestureResponderEvent) => void;
  accessibilityLabel?: string;
}

export function GlassListRow({
  title,
  subtitle,
  icon,
  iconColor,
  value,
  chevron,
  switchValue,
  onSwitch,
  right,
  left,
  destructive,
  selected,
  disabled,
  onPress,
  onLongPress,
  accessibilityLabel,
}: GlassListRowProps) {
  const { colors } = useTheme();
  const isSwitch = switchValue !== undefined;
  const press = isSwitch ? () => onSwitch?.(!switchValue) : onPress;
  const row = (
    <View style={[styles.row, selected ? { backgroundColor: colors.accentSoft } : null]}>
      {left ?? (icon ? (
        <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
          <Icon name={icon} size={19} color={iconColor ?? (destructive ? colors.danger : colors.accent)} />
        </View>
      ) : null)}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="callout" tone={destructive ? 'danger' : 'primary'} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="footnote" tone="secondary" numberOfLines={3}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="subhead" tone="secondary" numberOfLines={1} style={{ maxWidth: '45%' }}>
          {value}
        </Text>
      ) : null}
      {right}
      {isSwitch ? <GlassSwitch value={!!switchValue} onValueChange={(v) => onSwitch?.(v)} disabled={disabled} /> : null}
      {selected ? <Icon name="checkmark" size={20} tone="accent" /> : null}
      {chevron ? <Icon name="chevron-forward" size={18} tone="tertiary" /> : null}
    </View>
  );
  if (!press && !onLongPress) return row;
  return (
    <PressableScale
      scale={0.99}
      onPress={press}
      onLongPress={onLongPress}
      disabled={disabled}
      accessibilityRole={isSwitch ? 'switch' : 'button'}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={isSwitch ? { checked: !!switchValue } : undefined}
    >
      {row}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: dimensions.rowMinHeight,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconWrap: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
