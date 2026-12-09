import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { GlassSegmented } from '@/components/glass/GlassControls';
import { useTheme } from '@/theme/ThemeProvider';
import { radius as R, spacing } from '@/theme/tokens';
import { updateSettings, useSetting } from '@/store/settings';
import { useLang, useT } from '@/i18n';
import type { Key } from '@/i18n';

const FEATURES: { icon: IconName; title: Key; body: Key }[] = [
  { icon: 'book-outline', title: 'misc.welcome.f1.title', body: 'misc.welcome.f1.body' },
  { icon: 'pricetags-outline', title: 'misc.welcome.f2.title', body: 'misc.welcome.f2.body' },
  { icon: 'cloud-download-outline', title: 'misc.welcome.f3.title', body: 'misc.welcome.f3.body' },
  { icon: 'shield-checkmark-outline', title: 'misc.welcome.f4.title', body: 'misc.welcome.f4.body' },
];

export default function Welcome() {
  const t = useT();
  const router = useRouter();
  const { colors } = useTheme();
  const lang = useLang();
  const pref = useSetting('lang');

  return (
    <Screen headerHidden contentStyle={{ justifyContent: 'center' }}>
      <View style={{ alignItems: 'center', gap: spacing.md, paddingTop: spacing.xl }}>
        <View
          style={{
            width: 84,
            height: 84,
            borderRadius: 28,
            backgroundColor: colors.accentSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="sparkles-outline" size={42} tone="accent" />
        </View>
        <Text variant="largeTitle" align="center">
          {t('misc.welcome.title')}
        </Text>
        <Text variant="body" tone="secondary" align="center">
          {t('misc.welcome.subtitle')}
        </Text>
      </View>

      <GlassSegmented
        value={pref === 'system' ? lang : pref}
        onChange={(v) => updateSettings({ lang: v })}
        options={[
          { value: 'pt', label: 'Português' },
          { value: 'en', label: 'English' },
        ]}
      />

      <View style={{ gap: spacing.md }}>
        {FEATURES.map((f) => (
          <GlassCard key={f.title} radius={R.lg} padding={spacing.md} blur={false}>
            <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: colors.accentSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name={f.icon} size={22} tone="accent" />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="callout" weight="700">
                  {t(f.title)}
                </Text>
                <Text variant="footnote" tone="secondary">
                  {t(f.body)}
                </Text>
              </View>
            </View>
          </GlassCard>
        ))}
      </View>

      <Text variant="footnote" tone="tertiary" align="center">
        {t('misc.welcome.legal')}
      </Text>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.sm }}>
        <GlassButton variant="plain" size="sm" title={t('settings.terms')} onPress={() => router.push('/legal/terms')} />
        <GlassButton variant="plain" size="sm" title={t('settings.privacy')} onPress={() => router.push('/legal/privacy')} />
      </View>

      <GlassButton
        title={t('misc.welcome.accept')}
        variant="primary"
        size="lg"
        fullWidth
        onPress={() => {
          updateSettings({ termsAcceptedAt: Date.now() });
          router.replace('/');
        }}
      />
    </Screen>
  );
}
