import React, { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, useScreenInsets } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { EmptyState, ErrorView, LoadingView, SectionHeader } from '@/components/ui/States';
import { GlassButton, GlassIconButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { GlassListRow, GlassPanel } from '@/components/glass/GlassPanel';
import { useUI } from '@/components/glass/UIProvider';
import { KIND_LABEL, PubCover } from '@/components/domain/PubCard';
import { MediaItemRow } from '@/components/domain/MediaItemRow';
import { useMediaMenu } from '@/components/domain/useMediaMenu';
import { languageName } from '@/components/domain/LangFilter';
import { useLive } from '@/db/events';
import { deletePublication, getPublication, listDocuments, setFavorite } from '@/db/publications';
import { listMedia } from '@/db/playlists';
import { listHistory } from '@/db/user';
import { installPackFromUrl } from '@/services/packs';
import { isBibleApiPub } from '@/services/bibleApi';
import { errorMessage } from '@/services/network';
import { spacing } from '@/theme/tokens';
import type { DocumentRow, MediaRow, Publication } from '@/types';
import { formatBytes, formatDate } from '@/utils/format';
import { param, playerHref, readerHref, searchHref } from '@/utils/nav';
import { useLang, useT } from '@/i18n';

type Row = { t: 'group'; title: string } | { t: 'doc'; doc: DocumentRow };

function buildRows(docs: DocumentRow[]): Row[] {
  const rows: Row[] = [];
  let last: string | null | undefined;
  for (const d of docs) {
    if (d.grp && d.grp !== last) rows.push({ t: 'group', title: d.grp });
    last = d.grp;
    rows.push({ t: 'doc', doc: d });
  }
  return rows;
}

interface DetailData {
  pub: Publication;
  docs: DocumentRow[];
  media: MediaRow[];
  last: { docKey: string; blockIdx: number | null; title: string } | null;
}

function Body({ data }: { data: DetailData }) {
  const t = useT();
  const lang = useLang();
  const ui = useUI();
  const router = useRouter();
  const insets = useScreenInsets();
  const { busy, openMenu } = useMediaMenu();
  const [updating, setUpdating] = useState(false);
  const { pub, docs, media, last } = data;
  const rows = useMemo(() => buildRows(docs), [docs]);
  const first = docs[0];

  const update = async () => {
    if (!pub.sourceUrl) return;
    setUpdating(true);
    try {
      const p = await installPackFromUrl(pub.sourceUrl);
      ui.toast(t('library.updated', { title: p.title }), 'success');
    } catch (e) {
      ui.alert({ title: t('common.error'), message: errorMessage(e) });
    } finally {
      setUpdating(false);
    }
  };

  const meta = [
    t(KIND_LABEL[pub.kind]),
    languageName(pub.lang),
    pub.year ? String(pub.year) : null,
    pub.size ? formatBytes(pub.size) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const header = (
    <View style={{ gap: spacing.lg, paddingBottom: spacing.md }}>
      <View style={{ flexDirection: 'row', gap: spacing.lg, alignItems: 'center' }}>
        <PubCover pub={pub} size={112} />
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text variant="title">{pub.title}</Text>
          <Text variant="footnote" tone="secondary">
            {meta}
          </Text>
          <Text variant="caption" tone="tertiary">
            {t(`library.source.${pub.source}` as const)} · {formatDate(pub.installedAt, lang)}
          </Text>
        </View>
      </View>

      {pub.description ? (
        <Text variant="body" tone="secondary">
          {pub.description}
        </Text>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {first ? (
          <GlassButton
            variant="primary"
            icon={last ? 'play' : 'book-outline'}
            title={last ? t('library.continueReading') : t('library.startReading')}
            onPress={() =>
              router.push(last ? readerHref(pub.id, last.docKey, { block: last.blockIdx }) : readerHref(pub.id, first.key))
            }
          />
        ) : null}
        <GlassButton icon="search" title={t('common.search')} onPress={() => router.push(searchHref({ pubId: pub.id }))} />
        {pub.sourceUrl && !isBibleApiPub(pub.id) ? (
          <GlassButton icon="refresh" title={t('library.update')} loading={updating} onPress={() => void update()} />
        ) : null}
      </View>

      {last ? (
        <GlassCard padding={spacing.md}>
          <Text variant="caption" tone="secondary">
            {t('library.lastRead')}
          </Text>
          <Text variant="callout" weight="600" numberOfLines={1}>
            {last.title}
          </Text>
        </GlassCard>
      ) : null}

      {isBibleApiPub(pub.id) ? (
        <Text variant="footnote" tone="tertiary">
          {t('library.bibleApiNote')}
        </Text>
      ) : null}

      {media.length ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title={t('library.mediaOfPub')} subtitle={t('common.items', { count: media.length })} />
          {media.map((m) => (
            <MediaItemRow
              key={m.id}
              media={m}
              busy={!!busy[m.id]}
              onPress={() => router.push(playerHref({ mediaId: m.id }))}
              onMore={(a) => openMenu(m, a)}
            />
          ))}
        </View>
      ) : null}

      <SectionHeader title={t('library.contents')} subtitle={t('common.items', { count: docs.length })} />
    </View>
  );

  return (
    <FlatList
      data={rows}
      keyExtractor={(r) => (r.t === 'group' ? 'g:' + r.title : 'd:' + r.doc.id)}
      contentContainerStyle={{
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
        paddingHorizontal: spacing.lg,
        maxWidth: 760,
        width: '100%',
        alignSelf: 'center',
      }}
      showsVerticalScrollIndicator={false}
      initialNumToRender={20}
      ListHeaderComponent={header}
      ListEmptyComponent={<EmptyState icon="document-outline" title={t('library.noContents')} />}
      renderItem={({ item }) =>
        item.t === 'group' ? (
          <Text variant="overline" tone="accent" style={{ marginTop: spacing.md, marginBottom: spacing.xs }}>
            {item.title.toUpperCase()}
          </Text>
        ) : (
          <GlassPanel style={{ marginBottom: spacing.xs }}>
            <GlassListRow
              title={item.doc.title}
              chevron
              onPress={() => router.push(readerHref(pub.id, item.doc.key))}
            />
          </GlassPanel>
        )
      }
    />
  );
}

export default function PublicationDetail() {
  const t = useT();
  const ui = useUI();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const pubId = param(params.id) ?? '';

  const view = useLive(
    ['publications', 'documents', 'media', 'history'],
    async (): Promise<DetailData | null> => {
      const pub = await getPublication(pubId);
      if (!pub) return null;
      const [docs, media, hist] = await Promise.all([listDocuments(pubId), listMedia({ pubId }), listHistory(200)]);
      const h = hist.find((x) => x.pubId === pubId);
      return { pub, docs, media, last: h ? { docKey: h.docKey, blockIdx: h.blockIdx, title: h.title } : null };
    },
    [pubId],
  );
  const data = view.data;

  if (view.loading && data === undefined) {
    return (
      <Screen title="" back>
        <LoadingView />
      </Screen>
    );
  }
  if (view.error) {
    return (
      <Screen title="" back>
        <ErrorView error={view.error} onRetry={view.refresh} />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen title={t('common.notFound')} back>
        <EmptyState icon="alert-circle-outline" title={t('reader.docMissing')} actionLabel={t('nav.library')} onAction={() => router.replace('/library')} />
      </Screen>
    );
  }

  const pub = data.pub;
  return (
    <Screen
      title={pub.shortTitle}
      back
      scroll={false}
      right={
        <>
          <GlassIconButton
            bare
            icon={pub.favorite ? 'star' : 'star-outline'}
            active={pub.favorite}
            accessibilityLabel={pub.favorite ? t('library.unfavorite') : t('library.favorite')}
            onPress={() => void setFavorite(pub.id, !pub.favorite)}
          />
          {pub.source !== 'bundled' ? (
            <GlassIconButton
              bare
              icon="trash-outline"
              accessibilityLabel={t('common.delete')}
              onPress={() =>
                ui.confirm({
                  title: t('common.confirmDelete', { name: pub.title }),
                  message: t('library.deletePubMessage'),
                  confirmLabel: t('common.delete'),
                  destructive: true,
                  onConfirm: async () => {
                    await deletePublication(pub.id);
                    router.back();
                  },
                })
              }
            />
          ) : null}
        </>
      }
    >
      <Body data={data} />
    </Screen>
  );
}
