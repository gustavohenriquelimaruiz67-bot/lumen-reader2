import React, { useMemo } from 'react';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { GlassIconButton } from '@/components/glass/GlassButton';
import { GlassListRow, GlassPanel } from '@/components/glass/GlassPanel';
import { useUI } from '@/components/glass/UIProvider';
import { useLive } from '@/db/events';
import { listPublications } from '@/db/publications';
import { clearHistory, listHistory } from '@/db/user';
import { relativeTime } from '@/utils/format';
import { readerHref } from '@/utils/nav';
import { useT } from '@/i18n';

export default function History() {
  const t = useT();
  const ui = useUI();
  const router = useRouter();
  const history = useLive(['history'], () => listHistory(200));
  const pubs = useLive(['publications'], () => listPublications({ limit: 500 }));
  const titles = useMemo(() => new Map((pubs.data ?? []).map((p) => [p.id, p.shortTitle] as const)), [pubs.data]);
  const list = history.data ?? [];

  return (
    <Screen
      title={t('personal.history')}
      back
      right={
        list.length ? (
          <GlassIconButton
            bare
            icon="trash-outline"
            accessibilityLabel={t('personal.clearHistory')}
            onPress={() =>
              ui.confirm({
                title: t('personal.clearHistory'),
                message: t('personal.clearHistoryMessage'),
                confirmLabel: t('common.clear'),
                destructive: true,
                onConfirm: () => clearHistory(),
              })
            }
          />
        ) : undefined
      }
    >
      {history.loading && !history.data ? <LoadingView /> : null}
      {history.error ? <ErrorView error={history.error} onRetry={history.refresh} /> : null}
      {history.data && !list.length ? (
        <EmptyState icon="time-outline" title={t('personal.historyEmptyTitle')} message={t('personal.historyEmptyMessage')} actionLabel={t('nav.library')} onAction={() => router.replace('/library')} />
      ) : null}
      {list.length ? (
        <GlassPanel>
          {list.map((h) => (
            <GlassListRow
              key={h.id}
              icon="book-outline"
              title={h.title}
              subtitle={`${titles.get(h.pubId) ?? h.pubId} · ${relativeTime(h.openedAt)}`}
              chevron
              onPress={() => router.push(readerHref(h.pubId, h.docKey, { block: h.blockIdx }))}
            />
          ))}
        </GlassPanel>
      ) : null}
    </Screen>
  );
}
