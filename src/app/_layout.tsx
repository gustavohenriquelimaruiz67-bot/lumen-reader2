import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { GlassProvider } from '@/components/glass/GlassProvider';
import { UIProvider } from '@/components/glass/UIProvider';
import { IncomingFiles } from '@/components/domain/IncomingFiles';
import { getDb } from '@/db/client';
import { loadSettings } from '@/store/settings';
import { ensureBundledPacks } from '@/services/packs';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function Shell() {
  const { isDark } = useTheme();
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} translucent />
      <IncomingFiles />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: 'transparent' },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="welcome" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="player" options={{ animation: 'slide_from_bottom' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await getDb();
        await loadSettings();
        await ensureBundledPacks();
      } catch {
        // Individual screens surface their own database errors with a retry button.
      } finally {
        if (alive) setReady(true);
        await SplashScreen.hideAsync().catch(() => undefined);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <GlassProvider>
          <UIProvider>
            <Shell />
          </UIProvider>
        </GlassProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
