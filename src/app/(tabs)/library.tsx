import React, { useMemo, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { GlassIconButton } from '@/components/glass/GlassButton';
import { GlassChip, GlassSegmented } from '@/components/glass/GlassControls';
import { GlassInput } from '@/components/glass/GlassInput';
import { useUI } from '@/components/glass/UIProvider';
import { PubCard, KIND_LABEL } from '@/components/domain/PubCard';
import { MediaItemRow } from '@/components/domain/MediaItemRow';
import { openLangFilter } from '@/components/domain/LangFilter';
import { useMediaMenu } from '@/components/domain/useMediaMenu';
import { useLive } from '@/db/events';
import { deletePublication, listPublications, publicationLanguages, setFavorite } from '@/db/publications';
import type { PubSort } from '@/db/publications';
import { listMedia } from '@/db/playlists';
import { addMediaFromUrl, importMediaFromGallery, importMediaFromPicker } from '@/services/media';
import { importPackFromPicker, installPackFromUrl } from '@/services/packs';
import { updateSettings, useSetting } from '@/store/settings';
import { spacing } from '@/theme/tokens';
import type { PubKind, Publication } from '@/types';
import { PUB_KINDS } from '@/types';
import { playerHref, pubHref, searchHref } from '@/utils/nav';
import { useT } from '@/i18n';

type Tab = 'pubs' | 'video' | 'audio';

export default function Library() {
  const t = useT();
  const ui = useUI();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const sort = useSetting('librarySort');
  const view = useSetting('libraryView');
  const contentLangs = useSetting('contentLangs');
  const [tab, setTab] = useState<Tab>('pubs');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<PubKind | null>(null);
  const { busy, run, openMenu: mediaMenu } = useMediaMenu();

  const langKey = contentLangs.join(',');
  const pubs = useLive(
    ['publications'],
    () => listPublications({ q, kind: kind ?? undefined, langs: contentLangs, sort }),
    [q, kind, sort, langKey],
  );
  const everyPub = useLive(['publications'], () => listPublications());
  const langs = useLive(['publications'], publicationLanguages);
  const media = useLive(
    ['media'],
    () => listMedia({ kinds: tab === 'audio' ? ['audio'] : ['video', 'image'], q, sort: 'title' }),
    [tab, q],
  );

  const kindsPresent = useMemo(() => {
    const set = new Set<PubKind>();
    (everyPub.data ?? []).forEach((p) => set.add(p.kind));
    return PUB_KINDS.filter((k) => set.has(k));
  }, [everyPub.data]);

  const maxW = Math.min(width, 760) - spacing.lg * 2;
  const cols = maxW >= 560 ? 4 : maxW >= 400 ? 3 : 2;
  const cardW = Math.floor((maxW - spacing.md * (cols - 1)) / cols);

  /* ------------------------------------------------------------- actions */

  const sortMenu = (anchor: { x: number; y: number }) => {
    const opts: { id: PubSort; label: string }[] = [
      { id: 'title', label: t('library.sort.title') },
      { id: 'year', label: t('library.sort.year') },
      { id: 'symbol', label: t('library.sort.symbol') },
      { id: 'size', label: t('library.sort.size') },
      { id: 'frequent', label: t('library.sort.frequent') },
      { id: 'rare', label: t('library.sort.rare') },
    ];
    ui.menu(
      opts.map((o) => ({ label: o.label, checked: sort === o.id, onPress: () => updateSettings({ librarySort: o.id }) })),
      anchor,
    );
  };

  const addMenu = (anchor: { x: number; y: number }) => {
    if (tab === 'pubs') {
      ui.menu(
        [
          { label: t('library.importPack'), icon: 'document-attach-outline', onPress: () => void run(async () => {
              const p = await importPackFromPicker();
              if (p) ui.toast(t('misc.packInstalled', { title: p.title }), 'success');
            }) },
          {
            label: t('library.packFromUrl'),
            icon: 'link-outline',
            onPress: () =>
              ui.prompt({
                title: t('library.packFromUrl'),
                placeholder: 'https://…/pack.json',
                submitLabel: t('common.import'),
                validate: (v) => (/^https:\/\//i.test(v.trim()) ? null : t('misc.httpsOnly')),
                onSubmit: async (v) => {
                  const p = await installPackFromUrl(v.trim());
                  ui.toast(t('misc.packInstalled', { title: p.title }), 'success');
                },
              }),
          },
          { label: t('home.menu.catalogs'), icon: 'cloud-download-outline', separator: true, onPress: () => router.push('/catalog') },
        ],
        anchor,
      );
      return;
    }
    ui.menu(
      [
        { label: t('library.importFiles'), icon: 'folder-open-outline', onPress: () => void run(async () => {
            const rows = await importMediaFromPicker();
            if (rows.length) ui.toast(t('library.importedCount', { count: rows.length }), 'success');
          }) },
        { label: t('library.fromGallery'), icon: 'images-outline', onPress: () => void run(async () => {
            const rows = await importMediaFromGallery();
            if (rows.length) ui.toast(t('library.importedCount', { count: rows.length }), 'success');
          }) },
        {
          label: t('library.fromLink'),
          icon: 'link-outline',
          onPress: () =>
            ui.prompt({
              title: t('library.fromLink'),
              placeholder: 'https://…/audio.mp3',
              submitLabel: t('common.add'),
              validate: (v) => (/^https:\/\//i.test(v.trim()) ? null : t('misc.httpsOnly')),
              onSubmit: async (v) => {
                await addMediaFromUrl(v.trim(), '');
                ui.toast(t('media.added'), 'success');
              },
            }),
        },
      ],
      anchor,
    );
  };

  const pubMenu = (p: Publication, anchor: { x: number; y: number }) =>
    ui.menu(
      [
        { label: t('library.open'), icon: 'book-outline', onPress: () => router.push(pubHref(p.id)) },
        {
          label: p.favorite ? t('library.unfavorite') : t('library.favorite'),
          icon: p.favorite ? 'star' : 'star-outline',
          onPress: () => void setFavorite(p.id, !p.favorite),
        },
        { label: t('library.searchIn'), icon: 'search', onPress: () => router.push(searchHref({ pubId: p.id })) },
        ...(p.source === 'bundled'
          ? []
          : [
              {
                label: t('common.delete'),
                icon: 'trash-outline' as const,
                destructive: true,
                separator: true,
                onPress: () =>
                  ui.confirm({
                    title: t('common.confirmDelete', { name: p.title }),
                    message: t('library.deletePubMessage'),
                    confirmLabel: t('common.delete'),
                    destructive: true,
                    onConfirm: () => deletePublication(p.id),
                  }),
              },
            ]),
      ],
      anchor,
    );

  /* -------------------------------------------------------------- render */

  const showLang = (langs.data?.length ?? 0) > 1;

  const right = (
    <>
      {tab === 'pubs' ? (
        <>
          <GlassIconButton
            bare
            icon={view === 'grid' ? 'list-outline' : 'grid-outline'}
            accessibilityLabel={t('library.toggleView')}
            onPress={() => updateSettings({ libraryView: view === 'grid' ? 'list' : 'grid' })}
          />
          <GlassIconButton
            bare
            icon="swap-vertical"
            accessibilityLabel={t('library.sortBy')}
            onPress={(e) => sortMenu({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })}
          />
        </>
      ) : null}
      <GlassIconButton
        bare
        icon="add"
        accessibilityLabel={t('common.add')}
        onPress={(e) => addMenu({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })}
      />
    </>
  );

  const list = pubs.data ?? [];
  const mediaList = media.data ?? [];

  return (
    <Screen
      title={t('nav.library')}
      tabBar
      right={right}
      headerExtra={52}
      below={
        <View style={{ paddingHorizontal: spacing.md }}>
          <GlassSegmented
            value={tab}
            onChange={(v) => {
              setTab(v);
              setQ('');
            }}
            options={[
              { value: 'pubs', label: t('library.publications') },
              { value: 'video', label: t('library.video') },
              { value: 'audio', label: t('library.audio') },
            ]}
          />
        </View>
      }
    >
      <GlassInput
        icon="search"
        placeholder={t('library.filterPlaceholder')}
        value={q}
        onChangeText={setQ}
        clearable
        autoCorrect={false}
        returnKeyType="search"
      />

      {tab === 'pubs' ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
            <GlassChip label={t('library.allTypes')} selected={kind === null} onPress={() => setKind(null)} />
            {kindsPresent.map((k) => (
              <GlassChip key={k} label={t(KIND_LABEL[k])} selected={kind === k} onPress={() => setKind(kind === k ? null : k)} />
            ))}
            {showLang ? (
              <GlassChip
                icon="globe-outline"
                label={contentLangs.length ? contentLangs.map((c) => c.toUpperCase()).join(', ') : t('common.languages')}
                selected={contentLangs.length > 0}
                onPress={() => openLangFilter(ui)}
              />
            ) : null}
          </ScrollView>

          {pubs.loading && !pubs.data ? <LoadingView /> : null}
          {pubs.error ? <ErrorView error={pubs.error} onRetry={pubs.refresh} /> : null}
          {pubs.data && !list.length ? (
            <EmptyState
              icon="library-outline"
              title={q || kind || contentLangs.length ? t('library.noResults') : t('library.emptyTitle')}
              message={q || kind || contentLangs.length ? t('library.noResultsMessage') : t('library.emptyMessage')}
              actionLabel={t('library.importPack')}
              onAction={() => void run(async () => { await importPackFromPicker(); })}
              secondaryLabel={t('home.menu.catalogs')}
              onSecondary={() => router.push('/catalog')}
            />
          ) : null}

          {view === 'grid' ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
              {list.map((p) => (
                <PubCard
                  key={p.id}
                  pub={p}
                  layout="grid"
                  width={cardW}
                  onPress={() => router.push(pubHref(p.id))}
                  onMore={(a) => pubMenu(p, a)}
                />
              ))}
            </View>
          ) : (
            <View style={{ gap: spacing.sm }}>
              {list.map((p) => (
                <PubCard key={p.id} pub={p} layout="list" onPress={() => router.push(pubHref(p.id))} onMore={(a) => pubMenu(p, a)} />
              ))}
            </View>
          )}
        </>
      ) : (
        <>
          {media.loading && !media.data ? <LoadingView /> : null}
          {media.error ? <ErrorView error={media.error} onRetry={media.refresh} /> : null}
          {media.data && !mediaList.length ? (
            <EmptyState
              icon={tab === 'audio' ? 'musical-notes-outline' : 'videocam-outline'}
              title={q ? t('library.noResults') : tab === 'audio' ? t('library.noAudioTitle') : t('library.noVideoTitle')}
              message={q ? t('library.noResultsMessage') : t('library.noMediaMessage')}
              actionLabel={t('library.importFiles')}
              onAction={(): void => void run(async () => { await importMediaFromPicker(); })}
              secondaryLabel={t('home.menu.catalogs')}
              onSecondary={() => router.push('/catalog')}
            />
          ) : null}
          <View style={{ gap: spacing.sm }}>
            {mediaList.map((m) => (
              <MediaItemRow
                key={m.id}
                media={m}
                busy={!!busy[m.id]}
                onPress={() => router.push(playerHref({ mediaId: m.id }))}
                onMore={(a) => mediaMenu(m, a)}
              />
            ))}
          </View>
          {mediaList.length ? (
            <Text variant="footnote" tone="tertiary" align="center">
              {t('library.mediaFooter')}
            </Text>
          ) : null}
        </>
      )}
    </Screen>
  );
}
