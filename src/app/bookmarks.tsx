import React, { useMemo } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { GlassListRow, GlassPanel } from '@/components/glass/GlassPanel';
import { useUI } from '@/components/glass/UIProvider';
import { useLive } from '@/db/events';
import { listPublications } from '@/db/publications';
import { deleteBookmark, listBookmarks } from '@/db/user';
import { bookmarkColors, spacing } from '@/theme/tokens';
import type { BookmarkRow } from '@/types';
import { readerHref } from '@/utils/nav';
import { useT } from '@/i18n';

export default function Bookmarks() {
  const t = useT();
  const ui = useUI();
  const router = useRouter();
  const marks = useLive(['bookmarks'], () => listBookmarks());
  const pubs = useLive(['publications'], () => listPublications({ limit: 500 }));
  const titles = useMemo(() => new Map((pubs.data ?? []).map((p) => [p.id, p.title] as const)), [pubs.data]);

  const groups = useMemo(() => {
    const m = new Map<string, BookmarkRow[]>();
    for (const b of marks.data ?? []) m.set(b.pubId, [...(m.get(b.pubId) ?? []), b]);
    return [...m.entries()];
  }, [marks.data]);

  return (
    <Screen title={t('personal.bookmarks')} back>
      {marks.loading && !marks.data ? <LoadingView /> : null}
      {marks.error ? <ErrorView error={marks.error} onRetry={marks.refresh} /> : null}
      {marks.data && !marks.data.length ? (
        <EmptyState icon="bookmarks-outline" title={t('reader.noBookmarks')} message={t('reader.noBookmarksMessage')} actionLabel={t('nav.library')} onAction={() => router.replace('/library')} />
      ) : null}
      {groups.map(([pubId, list]) => (
        <View key={pubId} style={{ gap: spacing.sm }}>
          <Text variant="overline" tone="accent">
            {(titles.get(pubId) ?? pubId).toUpperCase()}
          </Text>
          <GlassPanel>
            {list.map((b) => (
              <GlassListRow
                key={b.id}
                left={<View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: bookmarkColors[b.slot] ?? bookmarkColors[0] }} />}
                title={b.title}
                subtitle={b.snippet}
                chevron
                onPress={() => router.push(readerHref(b.pubId, b.docKey, { block: b.blockIdx }))}
                onLongPress={() =>
                  ui.confirm({
                    title: t('common.confirmDelete', { name: b.title }),
                    confirmLabel: t('common.delete'),
                    destructive: true,
                    onConfirm: () => deleteBookmark(b.id),
                  })
                }
              />
            ))}
          </GlassPanel>
        </View>
      ))}
      {groups.length ? (
        <Text variant="footnote" tone="tertiary" align="center">
          {t('reader.bookmarkLongPress')}
        </Text>
      ) : null}
    </Screen>
  );
}
