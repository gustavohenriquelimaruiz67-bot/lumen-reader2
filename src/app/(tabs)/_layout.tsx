import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { GlassTabBar } from '@/components/glass/GlassTabBar';
import type { TabBarLikeProps } from '@/components/glass/GlassTabBar';
import { useSetting } from '@/store/settings';

export default function TabsLayout() {
  const accepted = useSetting('termsAcceptedAt');
  if (!accepted) return <Redirect href="/welcome" />;

  return (
    <Tabs
      tabBar={(props) => <GlassTabBar {...(props as unknown as TabBarLikeProps)} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="bible" />
      <Tabs.Screen name="library" />
      <Tabs.Screen name="meetings" />
      <Tabs.Screen name="personal" />
    </Tabs>
  );
}
