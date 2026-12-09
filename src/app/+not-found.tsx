import React from 'react';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/ui/Screen';
import { EmptyState } from '@/components/ui/States';
import { useT } from '@/i18n';

export default function NotFound() {
  const t = useT();
  const router = useRouter();
  return (
    <Screen title={t('common.notFound')} back>
      <EmptyState
        icon="compass-outline"
        title={t('common.notFound')}
        actionLabel={t('nav.home')}
        onAction={() => router.replace('/')}
      />
    </Screen>
  );
}
