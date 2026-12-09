import React, { createContext, useContext, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Android blur needs a "blur target": the view whose pixels the BlurView samples.
 * We render one full-screen, static wallpaper (gradient + soft color blobs) as
 * the target. Every glass element in the app (header, tab bar, cards, menus,
 * dialogs, buttons) sits above it and blurs that wallpaper, so the whole UI
 * shares one consistent glass material at a low cost.
 */
interface GlassContextValue {
  target: React.RefObject<View | null>;
}

const GlassContext = createContext<GlassContextValue | null>(null);

export function useGlassTarget(): React.RefObject<View | null> | null {
  return useContext(GlassContext)?.target ?? null;
}

function Wallpaper() {
  const { colors } = useTheme();
  return (
    <View style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={[...colors.wallpaper]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.blob, styles.blobA, { backgroundColor: colors.blobs[0] }]} />
      <View style={[styles.blob, styles.blobB, { backgroundColor: colors.blobs[1] }]} />
      <View style={[styles.blob, styles.blobC, { backgroundColor: colors.blobs[2] }]} />
    </View>
  );
}

export function GlassProvider({ children }: { children: React.ReactNode }) {
  const target = useRef<View | null>(null);
  const { colors } = useTheme();
  const value = useMemo(() => ({ target }), []);

  return (
    <GlassContext.Provider value={value}>
      <View style={[styles.root, { backgroundColor: colors.bg }]}>
        <BlurTargetView ref={target} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Wallpaper />
        </BlurTargetView>
        {children}
      </View>
    </GlassContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  blob: { position: 'absolute', opacity: 0.55 },
  blobA: { width: 420, height: 420, borderRadius: 210, top: -120, left: -140 },
  blobB: { width: 360, height: 360, borderRadius: 180, top: '38%', right: -150 },
  blobC: { width: 460, height: 460, borderRadius: 230, bottom: -170, left: '-10%' },
});
