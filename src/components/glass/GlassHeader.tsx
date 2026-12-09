import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface } from './GlassSurface';
import { GlassIconButton } from './GlassButton';
import { Text } from '@/components/ui/Text';
import { dimensions, radius as R, spacing } from '@/theme/tokens';
import { useT } from '@/i18n';

export interface GlassHeaderProps {
  title?: string;
  subtitle?: string;
  /** Show a back button (calls onBack). */
  onBack?: () => void;
  left?: React.ReactNode;
  right?: React.ReactNode;
  /** Replace the title with a custom node (e.g. a search field). */
  center?: React.ReactNode;
  /** Extra content under the title row, inside the glass (tabs, chips…). */
  below?: React.ReactNode;
}

export function useHeaderHeight(extra = 0): number {
  const insets = useSafeAreaInsets();
  return insets.top + dimensions.headerHeight + extra;
}

/** Floating glass header, pinned to the top of a screen. */
export function GlassHeader({ title, subtitle, onBack, left, right, center, below }: GlassHeaderProps) {
  const insets = useSafeAreaInsets();
  const t = useT();
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <GlassSurface corners={{ top: 0, bottom: R.xl }} level="thick" fill="strong" elevation="md" highlight>
        <View style={{ paddingTop: insets.top }}>
          <View style={styles.row}>
            <View style={styles.side}>
              {onBack ? <GlassIconButton icon="chevron-back" onPress={onBack} accessibilityLabel={t('common.back')} bare size={dimensions.iconButtonSmall + 4} /> : null}
              {left}
            </View>
            <View style={styles.center}>
              {center ?? (
                <>
                  {title ? (
                    <Text variant="headline" numberOfLines={1} align="center">
                      {title}
                    </Text>
                  ) : null}
                  {subtitle ? (
                    <Text variant="caption" tone="secondary" numberOfLines={1} align="center">
                      {subtitle}
                    </Text>
                  ) : null}
                </>
              )}
            </View>
            <View style={[styles.side, { justifyContent: 'flex-end' }]}>{right}</View>
          </View>
          {below ? <View style={{ paddingBottom: spacing.sm }}>{below}</View> : null}
        </View>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0 },
  row: {
    height: dimensions.headerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  side: { minWidth: 88, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
