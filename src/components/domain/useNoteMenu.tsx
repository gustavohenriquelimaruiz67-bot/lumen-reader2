import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { useUI } from '@/components/glass/UIProvider';
import type { MenuItem } from '@/components/glass/UIProvider';
import { deleteNote, noteHasLocation } from '@/db/user';
import { shareText } from '@/services/share';
import { errorMessage } from '@/services/network';
import type { Note } from '@/types';
import { noteHref, readerHref } from '@/utils/nav';
import { useT } from '@/i18n';

/** Shared note actions (open, go to passage, share, delete). */
export function useNoteMenu() {
  const t = useT();
  const ui = useUI();
  const router = useRouter();

  const open = useCallback((n: Note) => router.push(noteHref(n.id)), [router]);

  const openMenu = useCallback(
    (n: Note, anchor: { x: number; y: number }) => {
      const items: MenuItem[] = [
        { label: t('common.edit'), icon: 'create-outline', onPress: () => open(n) },
      ];
      if (noteHasLocation(n)) {
        items.push({
          label: t('personal.goToPassage'),
          icon: 'book-outline',
          onPress: () => router.push(readerHref(n.pubId, n.docKey, { block: n.blockIdx })),
        });
      }
      items.push(
        {
          label: t('common.share'),
          icon: 'share-outline',
          onPress: () => void shareText([n.title, n.content].filter(Boolean).join('\n\n'), n.title || undefined),
        },
        {
          label: t('common.delete'),
          icon: 'trash-outline',
          destructive: true,
          separator: true,
          onPress: () =>
            ui.confirm({
              title: t('common.confirmDelete', { name: n.title || t('common.untitled') }),
              message: t('common.cannotUndo'),
              confirmLabel: t('common.delete'),
              destructive: true,
              onConfirm: async () => {
                try {
                  await deleteNote(n.id);
                  ui.toast(t('personal.noteDeleted'), 'success');
                } catch (e) {
                  ui.alert({ title: t('common.error'), message: errorMessage(e) });
                }
              },
            }),
        },
      );
      ui.menu(items, anchor);
    },
    [t, ui, router, open],
  );

  return { open, openMenu };
}
