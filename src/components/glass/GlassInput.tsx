import React, { forwardRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import type { StyleProp, TextInputProps, ViewStyle } from 'react-native';
import { GlassSurface } from './GlassSurface';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { radius as R, spacing, typography } from '@/theme/tokens';

export interface GlassInputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  icon?: IconName;
  error?: string | null;
  /** Show a clear (x) button when there is text. */
  clearable?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  /** Plain text color override for the input. */
  minHeight?: number;
}

export const GlassInput = forwardRef<TextInput, GlassInputProps>(function GlassInput(
  { label, icon, error, clearable, containerStyle, multiline, minHeight, value, onChangeText, onFocus, onBlur, ...rest },
  ref,
) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={[{ gap: spacing.xs }, containerStyle]}>
      {label ? (
        <Text variant="caption" tone="secondary" style={{ paddingHorizontal: spacing.xs }}>
          {label}
        </Text>
      ) : null}
      <GlassSurface
        radius={multiline ? R.md : R.pill}
        level="thin"
        fill={focused ? 'strong' : 'soft'}
        tint={error ? colors.danger + '22' : undefined}
      >
        <View style={[styles.row, multiline ? { alignItems: 'flex-start', paddingVertical: spacing.md } : null]}>
          {icon ? <Icon name={icon} size={19} tone="secondary" /> : null}
          <TextInput
            ref={ref}
            value={value}
            onChangeText={onChangeText}
            multiline={multiline}
            placeholderTextColor={colors.textTertiary}
            selectionColor={colors.accent}
            cursorColor={colors.accent}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            style={[
              typography.body,
              { color: colors.text, flex: 1, paddingVertical: 0, minHeight: minHeight ?? (multiline ? 96 : 46) },
              multiline ? { textAlignVertical: 'top' } : null,
            ]}
            {...rest}
          />
          {clearable && value ? (
            <PressableScale onPress={() => onChangeText?.('')} accessibilityLabel="Clear" hitSlop={10}>
              <Icon name="close-circle" size={19} tone="tertiary" />
            </PressableScale>
          ) : null}
        </View>
      </GlassSurface>
      {error ? (
        <Text variant="caption" tone="danger" style={{ paddingHorizontal: spacing.xs }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
});
