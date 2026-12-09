import React from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { GlassButton, GlassIconButton } from '@/components/glass/GlassButton';
import { GlassSurface } from '@/components/glass/GlassSurface';
import { useUI } from '@/components/glass/UIProvider';
import { MEDIA_ICON } from '@/components/domain/MediaItemRow';
import { AddMediaSheet, ItemEditSheet } from '@/components/domain/PlaylistSheets';
import { useLive } from '@/db/events';
import {
  addMediaToPlaylist,
  deletePlaylist,
  duplicateItem,
  exportPlaylist,
  getPlaylist,
  listItems,
  moveItem,
  removeItem,
  renamePlaylist,
} from '@/db/playlists';
import { importMediaFromGallery, importMediaFromPicker } from '@/services/media';
import { errorMessage } from '@/services/network';
import { shareFileContent } from '@/services/share';
import { useSetting } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { radius as R, spacing } from '@/theme/tokens';
import type { PlaylistItem } from '@/types';
import { formatDuration, slugify } from '@/utils/format';
import { param, playerHref } from '@/utils/nav';
import { useT } from '@/i18n';
import type { Key } from '@/i18n';

const END_LABEL: Record<'continue' | 'stop' | 'freeze', Key> = {
  continue: 'media.endContinue',
  stop: 'media.endStop',
  freeze: 'media.endFreeze',
};

function ItemRow({
  item,
  index,
  count,
  onPlay,
  onEdit,
  onMove,
  onMore,
}: {
  item: PlaylistItem;
  index: number;
  count: number;
  onPlay: () => void;
  onEdit: () => void;
  onMove: (dir: -1 | 1) => void;
  onMore: (anchor: { x: number; y: number }) => void;
}) {
  const t = useT();
  const { colors } = useTheme();
  const defaultEnd = useSetting('defaultEndAction');
  const trimmed = item.startMs > 0 || item.endMs > 0;
  const meta = [
    item.durationMs ? formatDuration(item.durationMs) : null,
    trimmed ? `${formatDuration(item.startMs)} → ${item.endMs ? formatDuration(item.endMs) : t('media.untilEnd')}` : null,
    t(END_LABEL[item.endAction ?? defaultEnd]),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <PressableScale onPress={onPlay} onLongPress={onEdit} accessibilityRole="button" accessibilityLabel={item.title}>
      <GlassSurface radius={R.lg} blur={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md }}>
          <View style={{ width: 28, alignItems: 'center' }}>
            <Text variant="footnote" tone="tertiary">
              {index + 1}
            </Text>
          </View>
          <View
            style={{ width: 42, height: 42, borderRadius: R.md, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name={MEDIA_ICON[item.kind]} size={20} tone="accent" />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="callout" weight="600" numberOfLines={2}>
              {item.title}
            </Text>
            <Text variant="caption" tone="secondary" numberOfLines={1}>
              {meta}
            </Text>
          </View>
          <View style={{ alignItems: 'center' }}>
            <GlassIconButton bare size={30} icon="chevron-up" accessibilityLabel={t('media.moveUp')} disabled={index === 0} onPress={() => onMove(-1)} />
            <GlassIconButton bare size={30} icon="chevron-down" accessibilityLabel={t('media.moveDown')} disabled={index === count - 1} onPress={() => onMove(1)} />
          </View>
          <GlassIconButton
            bare
            size={36}
            icon="ellipsis-vertical"
            accessibilityLabel={t('common.more')}
            onPress={(e) => onMore({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })}
          />
        </View>
      </GlassSurface>
    </PressableScale>
  );
}

export default function PlaylistScreen() {
  const t = useT();
  const ui = useUI();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(param(params.id));

  const view = useLive(
    ['playlists'],
    async () => {
      const pl = await getPlaylist(id);
      if (!pl) return null;
      return { pl, items: await listItems(id) };
    },
    [id],
  );

  const fail = (e: unknown) => ui.alert({ title: t('common.error'), message: errorMessage(e) });

  if (view.loading && view.data === undefined) {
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
  if (!view.data) {
    return (
      <Screen title={t('common.notFound')} back>
        <EmptyState icon="albums-outline" title={t('media.playlistMissing')} actionLabel={t('nav.personal')} onAction={() => router.replace('/personal')} />
      </Screen>
    );
  }

  const { pl, items } = view.data;
  const total = items.reduce((s, i) => s + (i.endMs > 0 ? Math.max(0, i.endMs - i.startMs) : Math.max(0, i.durationMs - i.startMs)), 0);

  const addFromFiles = async () => {
    try {
      const rows = await importMediaFromPicker();
      for (const m of rows) await addMediaToPlaylist(id, m);
      if (rows.length) ui.toast(t('media.addedCount', { count: rows.length }), 'success');
    } catch (e) {
      fail(e);
    }
  };
  const addFromGallery = async () => {
    try {
      const rows = await importMediaFromGallery();
      for (const m of rows) await addMediaToPlaylist(id, m);
      if (rows.length) ui.toast(t('media.addedCount', { count: rows.length }), 'success');
    } catch (e) {
      fail(e);
    }
  };

  const addMenu = (anchor: { x: number; y: number }) =>
    ui.menu(
      [
        {
          label: t('media.fromLibrary'),
          icon: 'library-outline',
          onPress: () => ui.sheet((close) => <AddMediaSheet playlistId={id} close={close} />, { title: t('media.fromLibrary'), fullHeight: true }),
        },
        { label: t('media.fromFiles'), icon: 'folder-open-outline', onPress: () => void addFromFiles() },
        { label: t('media.fromGallery'), icon: 'images-outline', onPress: () => void addFromGallery() },
      ],
      anchor,
    );

  const itemMenu = (item: PlaylistItem, anchor: { x: number; y: number }) =>
    ui.menu(
      [
        { label: t('media.play'), icon: 'play', onPress: () => router.push(playerHref({ playlistId: id, index: items.findIndex((i) => i.id === item.id) })) },
        {
          label: t('media.editItem'),
          icon: 'options-outline',
          onPress: () => ui.sheet((close) => <ItemEditSheet item={item} close={close} />, { title: t('media.editItem') }),
        },
        { label: t('media.duplicate'), icon: 'copy-outline', onPress: () => void duplicateItem(item.id) },
        {
          label: t('media.removeFromPlaylist'),
          icon: 'remove-circle-outline',
          destructive: true,
          separator: true,
          onPress: () => void removeItem(item.id),
        },
      ],
      anchor,
    );

  return (
    <Screen
      title={pl.name}
      subtitle={`${t('common.items', { count: items.length })}${total ? ' · ' + formatDuration(total) : ''}`}
      back
      right={
        <>
          <GlassIconButton bare icon="add" accessibilityLabel={t('common.add')} onPress={(e) => addMenu({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })} />
          <GlassIconButton
            bare
            icon="ellipsis-vertical"
            accessibilityLabel={t('common.more')}
            onPress={(e) =>
              ui.menu(
                [
                  {
                    label: t('common.rename'),
                    icon: 'create-outline',
                    onPress: () =>
                      ui.prompt({
                        title: t('common.rename'),
                        initial: pl.name,
                        validate: (v) => (v.trim() ? null : t('media.nameRequired')),
                        onSubmit: (v) => renamePlaylist(pl.id, v.trim()),
                      }),
                  },
                  {
                    label: t('common.export'),
                    icon: 'share-outline',
                    onPress: () =>
                      void (async () => {
                        try {
                          await shareFileContent(`${slugify(pl.name) || 'playlist'}.lumen-playlist.json`, await exportPlaylist(pl.id));
                        } catch (err) {
                          fail(err);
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
                        title: t('common.confirmDelete', { name: pl.name }),
                        message: t('common.cannotUndo'),
                        confirmLabel: t('common.delete'),
                        destructive: true,
                        onConfirm: async () => {
                          await deletePlaylist(pl.id);
                          router.back();
                        },
                      }),
                  },
                ],
                { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY },
              )
            }
          />
        </>
      }
    >
      {items.length ? (
        <>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            <GlassButton variant="primary" icon="play" title={t('media.playAll')} onPress={() => router.push(playerHref({ playlistId: id }))} />
            <GlassButton icon="add" title={t('common.add')} onPress={() => ui.sheet((close) => <AddMediaSheet playlistId={id} close={close} />, { title: t('media.fromLibrary'), fullHeight: true })} />
          </View>
          {items.map((it, i) => (
            <ItemRow
              key={it.id}
              item={it}
              index={i}
              count={items.length}
              onPlay={() => router.push(playerHref({ playlistId: id, index: i }))}
              onEdit={() => ui.sheet((close) => <ItemEditSheet item={it} close={close} />, { title: t('media.editItem') })}
              onMove={(dir) => void moveItem(id, it.id, dir)}
              onMore={(a) => itemMenu(it, a)}
            />
          ))}
        </>
      ) : (
        <EmptyState
          icon="albums-outline"
          title={t('media.emptyPlaylistTitle')}
          message={t('media.emptyPlaylistMessage')}
          actionLabel={t('media.fromLibrary')}
          onAction={() => ui.sheet((close) => <AddMediaSheet playlistId={id} close={close} />, { title: t('media.fromLibrary'), fullHeight: true })}
          secondaryLabel={t('media.fromFiles')}
          onSecondary={() => void addFromFiles()}
        />
      )}
    </Screen>
  );
}
