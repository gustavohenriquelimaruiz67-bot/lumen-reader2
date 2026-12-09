import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface } from './GlassSurface';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { dimensions, radius as R, spacing } from '@/theme/tokens';
import { useT } from '@/i18n';
import type { Key } from '@/i18n';

/** Structural subset of the React Navigation tab bar props that we use. */
export interface TabBarLikeProps {
  state: { index: number; routes: { key: string; name: string }[] };
  navigation: {
    navigate: (name: string) => void;
    emit: (e: { type: 'tabPress' | 'tabLongPress'; target?: string; canPreventDefault?: boolean }) => {
      defaultPrevented: boolean;
    };
  };
}

export const TAB_ITEMS: { name: string; label: Key; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', label: 'nav.home', icon: 'home-outline', iconActive: 'home' },
  { name: 'bible', label: 'nav.bible', icon: 'book-outline', iconActive: 'book' },
  { name: 'library', label: 'nav.library', icon: 'library-outline', iconActive: 'library' },
  { name: 'meetings', label: 'nav.meetings', icon: 'calendar-outline', iconActive: 'calendar' },
  { name: 'personal', label: 'nav.personal', icon: 'person-circle-outline', iconActive: 'person-circle' },
];

export function useTabBarSpace(): number {
  const insets = useSafeAreaInsets();
  return insets.bottom + dimensions.tabBarHeight + dimensions.tabBarMargin * 2;
}

/** Floating glass bottom navigation. */
export function GlassTabBar({ state, navigation }: TabBarLikeProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const t = useT();
  const activeName = state.routes[state.index]?.name;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, spacing.sm), paddingHorizontal: dimensions.tabBarMargin }]}
    >
      <GlassSurface radius={R.xl} level="thick" fill="strong" elevation="lg" style={styles.bar}>
        <View style={styles.row}>
          {TAB_ITEMS.map((item) => {
            const route = state.routes.find((r) => r.name === item.name);
            if (!route) return null;
            const focused = activeName === item.name;
            const onPress = () => {
              const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !e.defaultPrevented) navigation.navigate(item.name);
            };
            return (
              <PressableScale
                key={item.name}
                onPress={onPress}
                haptic
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={t(item.label)}
                style={{ flex: 1 }}
              >
                <View style={[styles.item, focused ? { backgroundColor: colors.accentSoft } : null]}>
                  <Icon name={focused ? item.iconActive : item.icon} size={22} color={focused ? colors.accent : colors.textSecondary} />
                  <Text
                    variant="caption"
                    weight={focused ? '700' : '500'}
                    color={focused ? colors.accent : colors.textSecondary}
                    numberOfLines={1}
                  >
                    {t(item.label)}
                  </Text>
                </View>
              </PressableScale>
            );
          })}
        </View>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  bar: { width: '100%', maxWidth: dimensions.maxContentWidth },
  row: { flexDirection: 'row', padding: spacing.xs, gap: spacing.xs },
  item: {
    height: dimensions.tabBarHeight - spacing.sm,
    borderRadius: R.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 2,
  },
});
