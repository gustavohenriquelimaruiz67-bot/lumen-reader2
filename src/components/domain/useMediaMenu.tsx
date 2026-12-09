import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import { useUI } from '@/components/glass/UIProvider';
import type { MenuItem } from '@/components/glass/UIProvider';
import { pickPlaylist } from '@/components/domain/pickers';
import { addMediaToPlaylist, renameMedia } from '@/db/playlists';
import { deleteMediaEntry, downloadMedia, removeDownload } from '@/services/media';
import { errorMessage } from '@/services/network';
import type { MediaRow } from '@/types';
import { playerHref } from '@/utils/nav';
import { useT } from '@/i18n';

/**
 * Shared behaviour for a media entry: play, add to playlist, download / remove
 * download, rename and delete (the last two only for the user's own files).
 * Used by Library, Meetings, Search and Playlist screens.
 */
export function useMediaMenu() {
  const t = useT();
  const ui = useUI();
  const router = useRouter();
  const [busy, setBusy] = useState<Record<string, boolean>>({});

  /** Run an async action, reporting failures in an alert and success in a toast. */
  const run = useCallback(
    async (fn: () => Promise<unknown>, okMsg?: string) => {
      try {
        await fn();
        if (okMsg) ui.toast(okMsg, 'success');
      } catch (e) {
        ui.alert({ title: t('common.error'), message: errorMessage(e) });
      }
    },
    [ui, t],
  );

  const download = useCallback(
    (m: MediaRow) => {
      setBusy((b) => ({ ...b, [m.id]: true }));
      void run(() => downloadMedia(m), t('common.downloaded')).finally(() => setBusy((b) => ({ ...b, [m.id]: false })));
    },
    [run, t],
  );

  const openMenu = useCallback(
    (m: MediaRow, anchor: { x: number; y: number }) => {
      const isUser = m.id.startsWith('u-');
      const items: MenuItem[] = [
        { label: t('media.play'), icon: 'play', onPress: () => router.push(playerHref({ mediaId: m.id })) },
        {
          label: t('media.addToPlaylist'),
          icon: 'albums-outline',
          onPress: () =>
            pickPlaylist(ui, async (id) => {
              await addMediaToPlaylist(id, m);
              ui.toast(t('media.addedToPlaylist'), 'success');
            }),
        },
      ];
      if (!m.localUri && /^https?:/i.test(m.url)) {
        items.push({ label: t('common.download'), icon: 'cloud-download-outline', onPress: () => download(m) });
      }
      if (m.localUri && !isUser) {
        items.push({
          label: t('library.removeDownload'),
          icon: 'cloud-offline-outline',
          onPress: () => void run(() => removeDownload(m)),
        });
      }
      if (isUser) {
        items.push(
          {
            label: t('common.rename'),
            icon: 'create-outline',
            separator: true,
            onPress: () =>
              ui.prompt({
                title: t('common.rename'),
                initial: m.title,
                validate: (v) => (v.trim() ? null : t('media.nameRequired')),
                onSubmit: (v) => renameMedia(m.id, v.trim()),
              }),
          },
          {
            label: t('common.delete'),
            icon: 'trash-outline',
            destructive: true,
            onPress: () =>
              ui.confirm({
                title: t('common.confirmDelete', { name: m.title }),
                confirmLabel: t('common.delete'),
                destructive: true,
                onConfirm: () => deleteMediaEntry(m),
              }),
          },
        );
      }
      ui.menu(items, anchor);
    },
    [t, ui, router, run, download],
  );

  return { busy, run, download, openMenu };
}
