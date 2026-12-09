import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/theme/ThemeProvider';
import { radius as R, shadow } from '@/theme/tokens';
import { useGlassTarget } from './GlassProvider';

export type GlassLevel = 'thin' | 'regular' | 'thick';
export type GlassFill = 'soft' | 'strong' | 'dense';

export interface GlassSurfaceProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Corner radius (defaults to radius.lg). */
  radius?: number;
  /** Per-edge radii; when set, overrides `radius` (e.g. header: bottom only). */
  corners?: { top?: number; bottom?: number };
  /** Blur strength token. */
  level?: GlassLevel;
  /** Translucent tint on top of the blur. */
  fill?: GlassFill;
  /** Real blur on/off. Off = frosted translucent layer only (cheap, for list rows). */
  blur?: boolean;
  /** Luminous 1px edge. */
  border?: boolean;
  /** Soft top reflection. */
  highlight?: boolean;
  /** Drop shadow level. */
  elevation?: 'none' | 'sm' | 'md' | 'lg';
  /** Override the fill color (e.g. tinted/selected states). */
  tint?: string;
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only';
  onLayout?: React.ComponentProps<typeof View>['onLayout'];
}

/**
 * The single glass material used by every component:
 *   blur of the wallpaper  +  translucent fill  +  top reflection  +  luminous edge  +  soft shadow
 *
 * On Android the BlurView needs a ref to the BlurTargetView (see GlassProvider).
 * If no target is available, or "reduce transparency" is on, it degrades to a
 * translucent/opaque fill so the UI is always legible.
 */
export function GlassSurface({
  children,
  style,
  radius = R.lg,
  corners,
  level = 'regular',
  fill = 'soft',
  blur = true,
  border = true,
  highlight = true,
  elevation = 'none',
  tint,
  pointerEvents,
  onLayout,
}: GlassSurfaceProps) {
  const { colors, reduceTransparency, blur: intensities } = useTheme();
  const target = useGlassTarget();
  const g = colors.glass;

  const fillColor = reduceTransparency
    ? g.fillOpaque
    : tint ?? (fill === 'dense' ? g.fillDense : fill === 'strong' ? g.fillStrong : g.fill);

  const wantsBlur = blur && !reduceTransparency;
  const androidReady = Platform.OS !== 'android' || target !== null;
  const showBlur = wantsBlur && androidReady;

  const blurProps =
    Platform.OS === 'android'
      ? {
          blurTarget: target ?? undefined,
          blurMethod: (Number(Platform.Version) >= 31 ? 'dimezisBlurViewSdk31Plus' : 'dimezisBlurView') as
            | 'dimezisBlurViewSdk31Plus'
            | 'dimezisBlurView',
        }
      : {};

  const rs: ViewStyle = corners
    ? {
        borderTopLeftRadius: corners.top ?? 0,
        borderTopRightRadius: corners.top ?? 0,
        borderBottomLeftRadius: corners.bottom ?? 0,
        borderBottomRightRadius: corners.bottom ?? 0,
      }
    : { borderRadius: radius };

  const shadowStyle: ViewStyle | undefined =
    elevation === 'none' ? undefined : shadow(elevation, g.shadow);

  return (
    <View
      onLayout={onLayout}
      pointerEvents={pointerEvents}
      style={[rs, shadowStyle, style]}
    >
      <View style={[StyleSheet.absoluteFill, rs, { overflow: 'hidden' }]} pointerEvents="none">
        {showBlur && (
          <BlurView
            intensity={intensities[level]}
            tint={g.tint}
            style={StyleSheet.absoluteFill}
            {...blurProps}
          />
        )}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: fillColor }]} />
        {highlight && !reduceTransparency && (
          <LinearGradient
            colors={[...g.highlight]}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.6, y: 0.7 }}
            style={[StyleSheet.absoluteFill, { opacity: 0.9 }]}
          />
        )}
      </View>
      {border && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            rs,
            {
              borderWidth: StyleSheet.hairlineWidth * 2,
              borderColor: g.border,
            },
          ]}
        />
      )}
      {children}
    </View>
  );
}
