import React, { useState } from 'react';
import { View } from 'react-native';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassInput } from '@/components/glass/GlassInput';
import { GlassListRow, GlassPanel } from '@/components/glass/GlassPanel';
import { GlassSegmented } from '@/components/glass/GlassControls';
import { useUI } from '@/components/glass/UIProvider';
import { MEDIA_ICON } from '@/components/domain/MediaItemRow';
import { Text } from '@/components/ui/Text';
import { EmptyState } from '@/components/ui/States';
import { useLive } from '@/db/events';
import { addMediaToPlaylist, listMedia, updateItem } from '@/db/playlists';
import { errorMessage } from '@/services/network';
import { spacing } from '@/theme/tokens';
import type { EndAction, MediaRow, PlaylistItem } from '@/types';
import { durationInput, formatDuration, parseDuration } from '@/utils/format';
import { useT } from '@/i18n';

/** Choose library media to add to a playlist (multi-select with search). */
export function AddMediaSheet({ playlistId, close }: { playlistId: number; close: () => void }) {
  const t = useT();
  const ui = useUI();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Map<string, MediaRow>>(new Map());
  const [busy, setBusy] = useState(false);
  const media = useLive(['media'], () => listMedia({ q, sort: 'title' }), [q]);
  const list = media.data ?? [];

  const toggle = (m: MediaRow) =>
    setPicked((p) => {
      const n = new Map(p);
      if (n.has(m.id)) n.delete(m.id);
      else n.set(m.id, m);
      return n;
    });

  const add = async () => {
    setBusy(true);
    try {
      for (const m of picked.values()) await addMediaToPlaylist(playlistId, m);
      ui.toast(t('media.addedCount', { count: picked.size }), 'success');
      close();
    } catch (e) {
      ui.alert({ title: t('common.error'), message: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: spacing.md }}>
      <GlassInput icon="search" placeholder={t('media.searchMedia')} value={q} onChangeText={setQ} clearable />
      {media.data && !list.length ? (
        <EmptyState icon="film-outline" title={t('media.libraryEmptyTitle')} message={t('media.libraryEmptyMessage')} />
      ) : (
        <GlassPanel>
          {list.slice(0, 120).map((m) => (
            <GlassListRow
              key={m.id}
              icon={MEDIA_ICON[m.kind]}
              title={m.title}
              subtitle={m.durationMs ? formatDuration(m.durationMs) : undefined}
              switchValue={picked.has(m.id)}
              onSwitch={() => toggle(m)}
            />
          ))}
        </GlassPanel>
      )}
      <GlassButton
        variant="primary"
        fullWidth
        icon="add"
        title={t('media.addSelected', { count: picked.size })}
        disabled={!picked.size}
        loading={busy}
        onPress={() => void add()}
      />
    </View>
  );
}

type EndChoice = 'default' | EndAction;

/** Edit title, trim (start/end) and the action at the end of a playlist item. */
export function ItemEditSheet({ item, close }: { item: PlaylistItem; close: () => void }) {
  const t = useT();
  const ui = useUI();
  const [title, setTitle] = useState(item.title);
  const [start, setStart] = useState(durationInput(item.startMs));
  const [end, setEnd] = useState(durationInput(item.endMs));
  const [action, setAction] = useState<EndChoice>(item.endAction ?? 'default');
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const s = parseDuration(start);
    const e = parseDuration(end);
    if (s == null || e == null) return setError(t('media.timeInvalid'));
    if (e > 0 && e <= s) return setError(t('media.endBeforeStart'));
    if (item.durationMs > 0 && s >= item.durationMs) return setError(t('media.startAfterEnd'));
    if (!title.trim()) return setError(t('media.nameRequired'));
    try {
      await updateItem(item.id, { title: title.trim(), startMs: s, endMs: e, endAction: action === 'default' ? null : action });
      close();
    } catch (err) {
      ui.alert({ title: t('common.error'), message: errorMessage(err) });
    }
  };

  const isImage = item.kind === 'image';
  return (
    <View style={{ gap: spacing.md }}>
      <GlassInput label={t('personal.noteTitle')} value={title} onChangeText={setTitle} />
      {!isImage ? (
        <>
          <Text variant="footnote" tone="secondary">
            {t('media.trimHint', { total: item.durationMs ? formatDuration(item.durationMs) : '—' })}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <GlassInput
              containerStyle={{ flex: 1 }}
              label={t('media.start')}
              placeholder="0:00"
              value={start}
              onChangeText={(v) => {
                setStart(v);
                setError(null);
              }}
              keyboardType="numbers-and-punctuation"
            />
            <GlassInput
              containerStyle={{ flex: 1 }}
              label={t('media.end')}
              placeholder={t('media.untilEnd')}
              value={end}
              onChangeText={(v) => {
                setEnd(v);
                setError(null);
              }}
              keyboardType="numbers-and-punctuation"
            />
          </View>
        </>
      ) : null}
      <View style={{ gap: spacing.xs }}>
        <Text variant="footnote" tone="secondary">
          {t('media.whenFinished')}
        </Text>
        <GlassSegmented<EndChoice>
          value={action}
          onChange={setAction}
          options={[
            { value: 'default', label: t('media.endDefault') },
            { value: 'continue', label: t('media.endContinue') },
            { value: 'stop', label: t('media.endStop') },
            { value: 'freeze', label: t('media.endFreeze') },
          ]}
        />
      </View>
      {error ? (
        <Text variant="footnote" tone="danger">
          {error}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <GlassButton title={t('common.cancel')} onPress={close} />
        <GlassButton title={t('common.save')} variant="primary" onPress={() => void save()} />
      </View>
    </View>
  );
}
