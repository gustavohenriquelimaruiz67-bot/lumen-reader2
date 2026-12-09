import React, { useEffect, useRef } from 'react';
import { Animated, Pressable } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { animation } from '@/theme/tokens';

export interface GlassSwitchProps {
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
}

const W = 52;
const H = 30;
const PAD = 3;

export function GlassSwitch({ value, onValueChange, disabled }: GlassSwitchProps) {
  const { colors } = useTheme();
  const v = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(v, { toValue: value ? 1 : 0, duration: animation.fast, useNativeDriver: false }).start();
  }, [value, v]);

  const bg = v.interpolate({ inputRange: [0, 1], outputRange: [colors.glass.fillStrong, colors.accent] });
  const x = v.interpolate({ inputRange: [0, 1], outputRange: [PAD, W - H + PAD] });

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={() => onValueChange(!value)}
      style={{ opacity: disabled ? 0.45 : 1 }}
    >
      <Animated.View
        style={{
          width: W,
          height: H,
          borderRadius: H / 2,
          backgroundColor: bg,
          borderWidth: 1,
          borderColor: colors.glass.border,
          justifyContent: 'center',
        }}
      >
        <Animated.View
          style={{
            width: H - PAD * 2 - 2,
            height: H - PAD * 2 - 2,
            borderRadius: (H - PAD * 2 - 2) / 2,
            backgroundColor: '#FFFFFF',
            transform: [{ translateX: x }],
            shadowColor: '#000',
            shadowOpacity: 0.25,
            shadowRadius: 3,
            shadowOffset: { width: 0, height: 1 },
            elevation: 2,
          }}
        />
      </Animated.View>
    </Pressable>
  );
}
