import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { EmptyState, ErrorView, LoadingView, SectionHeader } from '@/components/ui/States';
import { GlassButton, GlassIconButton } from '@/components/glass/GlassButton';
import { GlassChip, GlassSegmented } from '@/components/glass/GlassControls';
import { GlassInput } from '@/components/glass/GlassInput';
import { GlassListRow, GlassPanel } from '@/components/glass/GlassPanel';
import { useUI } from '@/components/glass/UIProvider';
import { NoteCard } from '@/components/domain/NoteCard';
import { PlaylistCard } from '@/components/domain/PlaylistCard';
import { useNoteMenu } from '@/components/domain/useNoteMenu';
import { useImportFlow } from '@/components/domain/useImportFlow';
import { useLive } from '@/db/events';
import { noteLabels } from '@/db/noteLabels';
import { createPlaylist, deletePlaylist, exportPlaylist, listPlaylists, renamePlaylist } from '@/db/playlists';
import { createTag, listBookmarks, listNotes, listTags } from '@/db/user';
import { errorMessage } from '@/services/network';
import { shareFileContent } from '@/services/share';
import { spacing } from '@/theme/tokens';
import type { Playlist } from '@/types';
import { newNoteHref, playerHref, playlistHref, tagHref } from '@/utils/nav';
import { slugify } from '@/utils/format';
import { useT } from '@/i18n';

type Tab = 'notes' | 'playlists';

export default function Personal() {
  const t = useT();
  const ui = useUI();
  const router = useRouter();
  const { open: openNote, openMenu: noteMenu } = useNoteMenu();
  const { pickAndImport } = useImportFlow();
  const [tab, setTab] = useState<Tab>('notes');
  const [q, setQ] = useState('');
  const [tagId, setTagId] = useState<number | null>(null);

  const notes = useLive(
    ['notes', 'tags', 'documents'],
    async () => {
      const list = await listNotes({ q, tagId: tagId ?? undefined });
      return { list, labels: await noteLabels(list) };
    },
    [q, tagId],
  );
  const tags = useLive(['tags', 'notes'], listTags);
  const playlists = useLive(['playlists'], listPlaylists);
  const bookmarks = useLive(['bookmarks'], () => listBookmarks());

  const fail = (e: unknown) => ui.alert({ title: t('common.error'), message: errorMessage(e) });

  const newTag = () =>
    ui.prompt({
      title: t('personal.newTag'),
      placeholder: t('personal.tagName'),
      submitLabel: t('common.create'),
      validate: (v) => (v.trim() ? null : t('media.nameRequired')),
      onSubmit: async (v) => {
        const id = await createTag(v.trim());
        router.push(tagHref(id));
      },
    });

  const newPlaylist = () =>
    ui.prompt({
      title: t('media.newPlaylist'),
      placeholder: t('media.playlistName'),
      submitLabel: t('common.create'),
      validate: (v) => (v.trim() ? null : t('media.nameRequired')),
      onSubmit: async (v) => {
        const id = await createPlaylist(v.trim());
        router.push(playlistHref(id));
      },
    });

  const addMenu = (anchor: { x: number; y: number }) =>
    ui.menu(
      [
        { label: t('personal.newNote'), icon: 'create-outline', onPress: () => router.push(newNoteHref({})) },
        { label: t('media.newPlaylist'), icon: 'albums-outline', onPress: newPlaylist },
        { label: t('personal.newTag'), icon: 'pricetag-outline', onPress: newTag },
        { label: t('personal.importFile'), icon: 'document-attach-outline', separator: true, onPress: () => void pickAndImport() },
      ],
      anchor,
    );

  const playlistMenu = (p: Playlist, anchor: { x: number; y: number }) =>
    ui.menu(
      [
        { label: t('media.open'), icon: 'albums-outline', onPress: () => router.push(playlistHref(p.id)) },
        {
          label: t('media.play'),
          icon: 'play',
          disabled: !p.itemCount,
          onPress: () => router.push(playerHref({ playlistId: p.id })),
        },
        {
          label: t('common.rename'),
          icon: 'create-outline',
          onPress: () =>
            ui.prompt({
              title: t('common.rename'),
              initial: p.name,
              validate: (v) => (v.trim() ? null : t('media.nameRequired')),
              onSubmit: (v) => renamePlaylist(p.id, v.trim()),
            }),
        },
        {
          label: t('common.export'),
          icon: 'share-outline',
          onPress: () =>
            void (async () => {
              try {
                const json = await exportPlaylist(p.id);
                await shareFileContent(`${slugify(p.name) || 'playlist'}.lumen-playlist.json`, json);
              } catch (e) {
                fail(e);
              }
            })(),
        },
        {
          label: t('common.delete'),
          icon: 'trash-outline',
          destructive: true,
          separator: true,
          onPress: () =>
            ui.confirm({
              title: t('common.confirmDelete', { name: p.name }),
              message: t('common.cannotUndo'),
              confirmLabel: t('common.delete'),
              destructive: true,
              onConfirm: () => deletePlaylist(p.id),
            }),
        },
      ],
      anchor,
    );

  const noteList = notes.data?.list ?? [];
  const plList = playlists.data ?? [];
  const tagList = tags.data ?? [];

  return (
    <Screen
      title={t('nav.personal')}
      tabBar
      right={
        <>
          <GlassIconButton bare icon="search" accessibilityLabel={t('common.search')} onPress={() => router.push('/search')} />
          <GlassIconButton
            bare
            icon="add"
            accessibilityLabel={t('common.add')}
            onPress={(e) => addMenu({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })}
          />
        </>
      }
    >
      <GlassPanel>
        <GlassListRow
          icon="bookmarks-outline"
          title={t('personal.bookmarks')}
          value={String(bookmarks.data?.length ?? 0)}
          chevron
          onPress={() => router.push('/bookmarks')}
        />
        <GlassListRow icon="time-outline" title={t('personal.history')} chevron onPress={() => router.push('/history')} />
        <GlassListRow icon="cloud-upload-outline" title={t('personal.backup')} chevron onPress={() => router.push('/settings')} />
      </GlassPanel>

      <GlassSegmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'notes', label: t('personal.notes'), icon: 'create-outline' },
          { value: 'playlists', label: t('personal.playlists'), icon: 'albums-outline' },
        ]}
      />

      {tab === 'notes' ? (
        <View style={{ gap: spacing.md }}>
          <GlassInput icon="search" placeholder={t('personal.searchNotes')} value={q} onChangeText={setQ} clearable returnKeyType="search" />

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t('personal.tags')} actionLabel={t('personal.newTag')} onAction={newTag} />
            {tagList.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingVertical: spacing.xs }}>
                <GlassChip label={t('personal.allNotes')} selected={tagId == null} onPress={() => setTagId(null)} />
                {tagList.map((tag) => (
                  <GlassChip
                    key={tag.id}
                    label={`${tag.name} · ${tag.noteCount ?? 0}`}
                    icon="pricetag-outline"
                    selected={tagId === tag.id}
                    onPress={() => setTagId(tagId === tag.id ? null : tag.id)}
                    onLongPress={() => router.push(tagHref(tag.id))}
                  />
                ))}
              </ScrollView>
            ) : (
              <Text variant="footnote" tone="secondary">
                {t('personal.noTagsMessage')}
              </Text>
            )}
            {tagId != null ? (
              <GlassButton size="sm" icon="options-outline" title={t('personal.manageTag')} onPress={() => router.push(tagHref(tagId))} />
            ) : null}
          </View>

          {notes.loading && !notes.data ? <LoadingView /> : null}
          {notes.error ? <ErrorView error={notes.error} onRetry={notes.refresh} /> : null}

          {notes.data && !noteList.length ? (
            <EmptyState
              icon="create-outline"
              title={q || tagId != null ? t('library.noResults') : t('personal.noNotesTitle')}
              message={q || tagId != null ? t('library.noResultsMessage') : t('personal.noNotesMessage')}
              actionLabel={t('personal.newNote')}
              onAction={() => router.push(newNoteHref({}))}
            />
          ) : null}

          {noteList.map((n) => (
            <NoteCard
              key={n.id}
              note={n}
              locationLabel={notes.data?.labels[n.id]}
              onPress={() => openNote(n)}
              onMore={(a) => noteMenu(n, a)}
            />
          ))}
        </View>
      ) : (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            <GlassButton variant="primary" icon="add" title={t('media.newPlaylist')} onPress={newPlaylist} />
            <GlassButton icon="download-outline" title={t('personal.importFile')} onPress={() => void pickAndImport()} />
          </View>
          {playlists.loading && !playlists.data ? <LoadingView /> : null}
          {playlists.error ? <ErrorView error={playlists.error} onRetry={playlists.refresh} /> : null}
          {playlists.data && !plList.length ? (
            <EmptyState icon="albums-outline" title={t('media.noPlaylistsTitle')} message={t('media.noPlaylistsMessage')} />
          ) : null}
          {plList.map((p) => (
            <PlaylistCard
              key={p.id}
              playlist={p}
              onPress={() => router.push(playlistHref(p.id))}
              onPlay={() => router.push(playerHref({ playlistId: p.id }))}
              onMore={(a) => playlistMenu(p, a)}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}
