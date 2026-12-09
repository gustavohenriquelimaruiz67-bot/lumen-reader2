import React from 'react';
import { KeyboardAvoidingView, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassHeader } from '@/components/glass/GlassHeader';
import type { GlassHeaderProps } from '@/components/glass/GlassHeader';
import { useTabBarSpace } from '@/components/glass/GlassTabBar';
import { useTheme } from '@/theme/ThemeProvider';
import { dimensions, spacing } from '@/theme/tokens';

export interface ScreenInsets {
  /** Padding to apply at the top of scroll content so it clears the header. */
  top: number;
  /** Padding to apply at the bottom so it clears the tab bar / footer / gesture bar. */
  bottom: number;
}

export interface ScreenProps extends Omit<GlassHeaderProps, 'onBack'> {
  /** Show the back button. `true` = router.back(). */
  back?: boolean | (() => void);
  /** Reserve room for the floating tab bar. */
  tabBar?: boolean;
  /** Wrap children in a ScrollView (default). Use false for FlatList/custom layouts. */
  scroll?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Hide the glass header entirely. */
  headerHidden?: boolean;
  /** Pinned glass element above the bottom edge (toolbars, mini player…). */
  footer?: React.ReactNode;
  /** Height reserved for `footer`. */
  footerHeight?: number;
  /** Handle the on-screen keyboard (forms). */
  keyboard?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** Extra header height (when `below` is used). */
  headerExtra?: number;
  children?: React.ReactNode;
}

const ScreenInsetsContext = React.createContext<ScreenInsets>({ top: 0, bottom: 0 });

/** Insets of the enclosing <Screen>, for FlatList contentContainerStyle. */
export function useScreenInsets(): ScreenInsets {
  return React.useContext(ScreenInsetsContext);
}

export function Screen({
  back,
  tabBar,
  scroll = true,
  onRefresh,
  refreshing,
  headerHidden,
  footer,
  footerHeight = 0,
  keyboard,
  contentStyle,
  headerExtra = 0,
  children,
  ...header
}: ScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const tabSpace = useTabBarSpace();

  const top = headerHidden ? insets.top + spacing.md : insets.top + dimensions.headerHeight + headerExtra + spacing.md;
  const bottom =
    (tabBar ? tabSpace : insets.bottom + spacing.lg) + (footer ? footerHeight + spacing.md : 0) + spacing.lg;

  const onBack = back ? (typeof back === 'function' ? back : () => (router.canGoBack() ? router.back() : router.replace('/'))) : undefined;

  const body = scroll ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        { paddingTop: top, paddingBottom: bottom, paddingHorizontal: spacing.lg, gap: spacing.lg },
        styles.centered,
        contentStyle,
      ]}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={!!refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
            progressViewOffset={top - spacing.lg}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
  );

  const inner = (
    <ScreenInsetsContext.Provider value={{ top, bottom }}>
      <View style={{ flex: 1 }}>
        {body}
        {headerHidden ? null : <GlassHeader {...header} onBack={onBack} />}
        {footer ? (
          <View
            pointerEvents="box-none"
            style={{
              position: 'absolute',
              left: spacing.md,
              right: spacing.md,
              bottom: (tabBar ? tabSpace : insets.bottom + spacing.sm) ,
              alignItems: 'center',
            }}
          >
            {footer}
          </View>
        ) : null}
      </View>
    </ScreenInsetsContext.Provider>
  );

  return keyboard ? (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      {inner}
    </KeyboardAvoidingView>
  ) : (
    inner
  );
}

const styles = StyleSheet.create({
  centered: { width: '100%', maxWidth: dimensions.maxContentWidth, alignSelf: 'center' },
});
