import React, { useState } from 'react';
import { View } from 'react-native';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassListRow, GlassPanel } from '@/components/glass/GlassPanel';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import { EmptyState } from '@/components/ui/States';
import { useUI } from '@/components/glass/UIProvider';
import type { UIApi } from '@/components/glass/UIProvider';
import { useLive } from '@/db/events';
import { listPlaylists, createPlaylist } from '@/db/playlists';
import { createTag, listTags } from '@/db/user';
import { spacing } from '@/theme/tokens';
import { formatDuration } from '@/utils/format';
import { t, useT } from '@/i18n';
import { errorMessage } from '@/services/network';

/* ---------------------------------------------------------- playlist picker */

function PlaylistPickerBody({ onPick, close }: { onPick: (id: number) => void | Promise<void>; close: () => void }) {
  const tr = useT();
  const ui = useUI();
  const { data } = useLive(['playlists'], listPlaylists);
  return (
    <View style={{ gap: spacing.md }}>
      <GlassButton
        icon="add"
        title={tr('media.newPlaylist')}
        variant="primary"
        fullWidth
        onPress={() =>
          ui.prompt({
            title: tr('media.newPlaylist'),
            placeholder: tr('media.playlistName'),
            submitLabel: tr('common.create'),
            validate: (v) => (v.trim() ? null : tr('media.nameRequired')),
            onSubmit: async (v) => {
              const id = await createPlaylist(v);
              close();
              await onPick(id);
            },
          })
        }
      />
      {data && data.length ? (
        <GlassPanel>
          {data.map((p) => (
            <GlassListRow
              key={p.id}
              icon="albums-outline"
              title={p.name}
              subtitle={`${tr('common.items', { count: p.itemCount ?? 0 })} · ${formatDuration(p.durationMs ?? 0)}`}
              onPress={async () => {
                close();
                await onPick(p.id);
              }}
            />
          ))}
        </GlassPanel>
      ) : (
        <Text variant="subhead" tone="secondary" align="center">
          {tr('media.noPlaylistsYet')}
        </Text>
      )}
    </View>
  );
}

/** Open the "add to playlist" sheet. `onPick` receives the chosen (or newly created) playlist id. */
export function pickPlaylist(ui: UIApi, onPick: (id: number) => void | Promise<void>): void {
  ui.sheet((close) => <PlaylistPickerBody onPick={onPick} close={close} />, { title: t('media.addToPlaylist') });
}

/* -------------------------------------------------------------- tag picker */

function TagPickerBody({
  initial,
  onDone,
  close,
}: {
  initial: number[];
  onDone: (ids: number[]) => void;
  close: () => void;
}) {
  const tr = useT();
  const ui = useUI();
  const { data } = useLive(['tags'], listTags);
  const [sel, setSel] = useState<number[]>(initial);
  const toggle = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <View style={{ gap: spacing.md }}>
      {data && data.length ? (
        <GlassPanel>
          {data.map((tag) => {
            const on = sel.includes(tag.id);
            return (
              <GlassListRow
                key={tag.id}
                title={tag.name}
                subtitle={tr('personal.notesCount', { count: tag.noteCount ?? 0 })}
                left={<Icon name={on ? 'checkbox' : 'square-outline'} size={24} tone={on ? 'accent' : 'tertiary'} />}
                onPress={() => toggle(tag.id)}
              />
            );
          })}
        </GlassPanel>
      ) : (
        <EmptyState icon="pricetags-outline" title={tr('personal.noTagsTitle')} message={tr('personal.noTagsMessage')} />
      )}
      <GlassButton
        icon="add"
        title={tr('personal.newTag')}
        fullWidth
        onPress={() =>
          ui.prompt({
            title: tr('personal.newTag'),
            placeholder: tr('personal.tagName'),
            submitLabel: tr('common.create'),
            validate: (v) => (v.trim() ? null : tr('media.nameRequired')),
            onSubmit: async (v) => {
              try {
                const id = await createTag(v);
                setSel((s) => (s.includes(id) ? s : [...s, id]));
              } catch (e) {
                throw new Error(errorMessage(e));
              }
            },
          })
        }
      />
      <GlassButton
        title={tr('common.done')}
        variant="primary"
        fullWidth
        onPress={() => {
          onDone(sel);
          close();
        }}
      />
    </View>
  );
}

/** Multi-select tag sheet (with "new tag"). `onDone` gets the final selection. */
export function pickTags(ui: UIApi, initial: number[], onDone: (ids: number[]) => void): void {
  ui.sheet((close) => <TagPickerBody initial={initial} onDone={onDone} close={close} />, { title: t('personal.tags') });
}
