import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { GlassCard } from '@/components/glass/GlassCard';
import { spacing } from '@/theme/tokens';
import { param } from '@/utils/nav';
import { useT } from '@/i18n';
import type { Key } from '@/i18n';

const SECTIONS: Record<'terms' | 'privacy', { title: Key; items: Key[] }> = {
  terms: {
    title: 'settings.terms',
    items: ['misc.legal.terms.1', 'misc.legal.terms.2', 'misc.legal.terms.3', 'misc.legal.terms.4', 'misc.legal.terms.5'],
  },
  privacy: {
    title: 'settings.privacy',
    items: ['misc.legal.privacy.1', 'misc.legal.privacy.2', 'misc.legal.privacy.3', 'misc.legal.privacy.4', 'misc.legal.privacy.5'],
  },
};

export default function Legal() {
  const t = useT();
  const kind = param(useLocalSearchParams<{ kind: string }>().kind) === 'privacy' ? 'privacy' : 'terms';
  const s = SECTIONS[kind];
  return (
    <Screen title={t(s.title)} back>
      <GlassCard padding={spacing.xl} contentStyle={{ gap: spacing.lg }}>
        {s.items.map((k) => (
          <Text key={k} variant="body" tone="secondary">
            {t(k)}
          </Text>
        ))}
      </GlassCard>
    </Screen>
  );
}
