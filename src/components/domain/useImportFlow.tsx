import { useCallback } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useUI } from '@/components/glass/UIProvider';
import { importFromUri } from '@/services/importer';
import { backupCounts, restoreBackup } from '@/services/backup';
import { errorMessage } from '@/services/network';
import { playerHref, playlistHref, pubHref } from '@/utils/nav';
import { useT } from '@/i18n';

/**
 * One flow for every file the app can import (pack, playlist, backup, audio/video).
 * `importUri` is used for files opened from outside the app; `pickAndImport`
 * opens the system file picker first.
 */
export function useImportFlow() {
  const ui = useUI();
  const router = useRouter();
  const t = useT();

  const importUri = useCallback(
    async (uri: string) => {
      try {
        const r = await importFromUri(
          uri,
          () =>
            new Promise((resolve) =>
              ui.choose<'audio' | 'video'>({
                title: t('misc.whatIsThisFile'),
                options: [
                  { label: t('library.audio'), value: 'audio', icon: 'musical-notes-outline' },
                  { label: t('library.video'), value: 'video', icon: 'videocam-outline' },
                ],
                onSelect: (v) => resolve(v),
              }),
            ),
        );
        if (r.kind === 'pack') {
          ui.toast(t('misc.packInstalled', { title: r.publication.title }), 'success');
          router.push(pubHref(r.publication.id));
        } else if (r.kind === 'playlist') {
          ui.toast(t('media.playlistImported'), 'success');
          router.push(playlistHref(r.id));
        } else if (r.kind === 'media') {
          ui.toast(t('media.added'), 'success');
          router.push(playerHref({ mediaId: r.row.id }));
        } else {
          const c = backupCounts(r.file);
          ui.confirm({
            title: t('settings.restoreTitle'),
            message: t('settings.restoreMessage', { notes: c.notes, tags: c.tags, playlists: c.playlists }),
            confirmLabel: t('settings.restore'),
            destructive: true,
            onConfirm: async () => {
              await restoreBackup(r.file);
              ui.toast(t('settings.restored'), 'success');
            },
          });
        }
      } catch (e) {
        ui.alert({ title: t('common.error'), message: errorMessage(e) });
      }
    },
    [ui, router, t],
  );

  const pickAndImport = useCallback(async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
      if (res.canceled || !res.assets?.length) return;
      await importUri(res.assets[0].uri);
    } catch (e) {
      ui.alert({ title: t('common.error'), message: errorMessage(e) });
    }
  }, [importUri, ui, t]);

  return { importUri, pickAndImport };
}
