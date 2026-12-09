import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { GlassIconButton } from '@/components/glass/GlassButton';
import { useUI } from '@/components/glass/UIProvider';
import { NoteCard } from '@/components/domain/NoteCard';
import { useNoteMenu } from '@/components/domain/useNoteMenu';
import { useLive } from '@/db/events';
import { noteLabels } from '@/db/noteLabels';
import { deleteTag, getTag, listNotes, renameTag } from '@/db/user';
import { errorMessage } from '@/services/network';
import { param } from '@/utils/nav';
import { useT } from '@/i18n';

export default function TagScreen() {
  const t = useT();
  const ui = useUI();
  const router = useRouter();
  const { open, openMenu } = useNoteMenu();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(param(params.id));

  const view = useLive(
    ['tags', 'notes', 'documents'],
    async () => {
      const tag = await getTag(id);
      if (!tag) return null;
      const notes = await listNotes({ tagId: id });
      return { tag, notes, labels: await noteLabels(notes) };
    },
    [id],
  );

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
        <EmptyState icon="pricetag-outline" title={t('personal.tagMissing')} actionLabel={t('nav.personal')} onAction={() => router.replace('/personal')} />
      </Screen>
    );
  }

  const { tag, notes, labels } = view.data;
  return (
    <Screen
      title={tag.name}
      subtitle={t('common.items', { count: notes.length })}
      back
      right={
        <>
          <GlassIconButton
            bare
            icon="create-outline"
            accessibilityLabel={t('common.rename')}
            onPress={() =>
              ui.prompt({
                title: t('common.rename'),
                initial: tag.name,
                validate: (v) => (v.trim() ? null : t('media.nameRequired')),
                onSubmit: async (v) => {
                  try {
                    await renameTag(tag.id, v.trim());
                  } catch (e) {
                    ui.alert({ title: t('common.error'), message: errorMessage(e) });
                  }
                },
              })
            }
          />
          <GlassIconButton
            bare
            icon="trash-outline"
            accessibilityLabel={t('common.delete')}
            onPress={() =>
              ui.confirm({
                title: t('common.confirmDelete', { name: tag.name }),
                message: t('personal.deleteTagMessage'),
                confirmLabel: t('common.delete'),
                destructive: true,
                onConfirm: async () => {
                  await deleteTag(tag.id);
                  router.back();
                },
              })
            }
          />
        </>
      }
    >
      {notes.length ? (
        notes.map((n) => <NoteCard key={n.id} note={n} locationLabel={labels[n.id]} onPress={() => open(n)} onMore={(a) => openMenu(n, a)} />)
      ) : (
        <EmptyState icon="pricetag-outline" title={t('personal.tagEmptyTitle')} message={t('personal.tagEmptyMessage')} />
      )}
    </Screen>
  );
}
