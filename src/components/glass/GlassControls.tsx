import React, { useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import type { LayoutChangeEvent, StyleProp, ViewStyle } from 'react-native';
import { GlassSurface } from './GlassSurface';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { radius as R, spacing } from '@/theme/tokens';

/* ----------------------------------------------------------------- Chip */

export interface GlassChipProps {
  label: string;
  icon?: IconName;
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  /** Optional dot color (e.g. tag/mark color). */
  dot?: string;
  style?: StyleProp<ViewStyle>;
}

export function GlassChip({ label, icon, selected, onPress, onLongPress, dot, style }: GlassChipProps) {
  const { colors } = useTheme();
  const body = (
    <GlassSurface
      radius={R.pill}
      level="thin"
      blur={false}
      fill={selected ? 'strong' : 'soft'}
      tint={selected ? colors.accent : undefined}
      highlight={!selected}
      style={style}
    >
      <View style={styles.chip}>
        {dot ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: dot }} /> : null}
        {icon ? <Icon name={icon} size={15} color={selected ? colors.accentText : colors.text} /> : null}
        <Text variant="footnote" weight="600" tone={selected ? 'onAccent' : 'primary'} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </GlassSurface>
  );
  if (!onPress && !onLongPress) return body;
  return (
    <PressableScale onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={label}>
      {body}
    </PressableScale>
  );
}

/* ------------------------------------------------------------ Segmented */

export interface GlassSegmentedProps<T extends string> {
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (v: T) => void;
  style?: StyleProp<ViewStyle>;
}

export function GlassSegmented<T extends string>({ options, value, onChange, style }: GlassSegmentedProps<T>) {
  const { colors } = useTheme();
  return (
    <GlassSurface radius={R.pill} level="thin" style={style}>
      <View style={{ flexDirection: 'row', padding: 4, gap: 4 }}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <PressableScale
              key={o.value}
              scale={0.97}
              onPress={() => onChange(o.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={o.label}
              style={{ flex: 1 }}
            >
              <View
                style={[
                  styles.segment,
                  { backgroundColor: active ? colors.accent : 'transparent', borderRadius: R.pill },
                ]}
              >
                {o.icon ? <Icon name={o.icon} size={16} color={active ? colors.accentText : colors.text} /> : null}
                <Text variant="footnote" weight="600" tone={active ? 'onAccent' : 'primary'} numberOfLines={1}>
                  {o.label}
                </Text>
              </View>
            </PressableScale>
          );
        })}
      </View>
    </GlassSurface>
  );
}

/* --------------------------------------------------------------- Slider */

export interface GlassSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  onComplete?: (v: number) => void;
  /** Accessibility label. */
  label: string;
}

const THUMB = 28;

export function GlassSlider({ value, min, max, step = 0, onChange, onComplete, label }: GlassSliderProps) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const widthRef = useRef(0);
  const latest = useRef(value);
  latest.current = value;
  const startX = useRef(0);
  // PanResponder is created once, so read the latest props through a ref.
  const props = useRef({ min, max, step, onChange, onComplete });
  props.current = { min, max, step, onChange, onComplete };

  const clampStep = (v: number) => {
    const p = props.current;
    let r = Math.min(p.max, Math.max(p.min, v));
    if (p.step > 0) r = Math.round((r - p.min) / p.step) * p.step + p.min;
    return Math.min(p.max, Math.max(p.min, r));
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const w = widthRef.current - THUMB;
        if (w <= 0) return;
        const x = Math.min(w, Math.max(0, e.nativeEvent.locationX - THUMB / 2));
        startX.current = x;
        const p = props.current;
        p.onChange(clampStep(p.min + (x / w) * (p.max - p.min)));
      },
      onPanResponderMove: (_e, g) => {
        const w = widthRef.current - THUMB;
        if (w <= 0) return;
        const x = Math.min(w, Math.max(0, startX.current + g.dx));
        const p = props.current;
        p.onChange(clampStep(p.min + (x / w) * (p.max - p.min)));
      },
      onPanResponderRelease: () => props.current.onComplete?.(latest.current),
    }),
  ).current;

  const onLayout = (e: LayoutChangeEvent) => {
    widthRef.current = e.nativeEvent.layout.width;
    setWidth(e.nativeEvent.layout.width);
  };

  const usable = Math.max(0, width - THUMB);
  const frac = max === min ? 0 : (value - min) / (max - min);
  const x = usable * Math.min(1, Math.max(0, frac));

  return (
    <View
      onLayout={onLayout}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const inc = step > 0 ? step : (max - min) / 10;
        const next = clampStep(value + (e.nativeEvent.actionName === 'increment' ? inc : -inc));
        onChange(next);
        onComplete?.(next);
      }}
      style={{ height: 40, justifyContent: 'center' }}
      {...pan.panHandlers}
    >
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.separator }} />
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: THUMB / 2, height: 6, borderRadius: 3, width: x, backgroundColor: colors.accent }}
      />
      <View pointerEvents="none" style={{ position: 'absolute', left: x, top: 6 }}>
        <GlassSurface radius={THUMB / 2} level="thin" fill="strong" elevation="sm" style={{ width: THUMB, height: THUMB }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm - 1,
    minHeight: 32,
  },
  segment: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 36,
    paddingHorizontal: spacing.sm,
  },
});
