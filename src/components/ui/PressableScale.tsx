import React, { useRef } from 'react';
import { Animated, Pressable } from 'react-native';
import type { GestureResponderEvent, PressableProps, StyleProp, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { animation, opacity as O } from '@/theme/tokens';
import { settingsStore } from '@/store/settings';

export interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  /** Scale while pressed (1 = none). */
  scale?: number;
  /** Light haptic tick on press (respects the haptics setting). */
  haptic?: boolean;
  onPress?: (e: GestureResponderEvent) => void;
}

/** Pressable with a smooth spring scale + fade: the app's tactile feedback. */
export function PressableScale({
  style,
  children,
  scale = animation.pressScale,
  haptic = false,
  disabled,
  onPress,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const v = useRef(new Animated.Value(1)).current;

  const to = (value: number) =>
    Animated.spring(v, { toValue: value, useNativeDriver: true, speed: 40, bounciness: 6 }).start();

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        to(scale);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(1);
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic && settingsStore.get().haptics) void Haptics.selectionAsync().catch(() => undefined);
        onPress?.(e);
      }}
    >
      <Animated.View
        style={[
          style,
          {
            transform: [{ scale: v }],
            opacity: disabled ? O.disabled : v.interpolate({ inputRange: [scale, 1], outputRange: [O.pressed, 1] }),
          },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}
