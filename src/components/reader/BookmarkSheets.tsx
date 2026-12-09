import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { GlassListRow, GlassPanel } from '@/components/glass/GlassPanel';
import { useUI } from '@/components/glass/UIProvider';
import type { UIApi } from '@/components/glass/UIProvider';
import { EmptyState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useLive } from '@/db/events';
import { deleteBookmark, listBookmarks, saveBookmark } from '@/db/user';
import { bookmarkColors, spacing } from '@/theme/tokens';
import type { BookmarkRow, Location } from '@/types';
import { readerHref } from '@/utils/nav';
import { t as tNow, useT } from '@/i18n';

const SLOTS = 10;

function Dot({ color }: { color: string }) {
  return <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: color }} />;
}

/** Pick one of the 10 bookmark slots of a publication to place a bookmark. */
function SlotPicker({ pubId, loc, title, snippet, close }: { pubId: string; loc: Location; title: string; snippet: string; close: () => void }) {
  const t = useT();
  const ui = useUI();
  const { data } = useLive(['bookmarks'], () => listBookmarks(pubId), [pubId]);
  const bySlot = new Map<number, BookmarkRow>();
  (data ?? []).forEach((b) => bySlot.set(b.slot, b));
  return (
    <View style={{ gap: spacing.md }}>
      <Text variant="subhead" tone="secondary">
        {t('reader.bookmarkHint')}
      </Text>
      <GlassPanel>
        {Array.from({ length: SLOTS }, (_, slot) => {
          const b = bySlot.get(slot);
          return (
            <GlassListRow
              key={slot}
              left={<Dot color={bookmarkColors[slot]} />}
              title={b ? b.title : t('reader.slotEmpty', { n: slot + 1 })}
              subtitle={b ? b.snippet : undefined}
              onPress={async () => {
                await saveBookmark(loc, slot, title, snippet);
                ui.toast(t('reader.bookmarkSaved'), 'success');
                close();
              }}
            />
          );
        })}
      </GlassPanel>
    </View>
  );
}

export function openBookmarkPicker(ui: UIApi, o: { loc: Location; title: string; snippet: string }): void {
  ui.sheet((close) => <SlotPicker pubId={o.loc.pubId} loc={o.loc} title={o.title} snippet={o.snippet} close={close} />, {
    title: tNow('reader.addBookmark'),
  });
}

/** Jump list of the bookmarks of one publication. */
function BookmarkList({ pubId, close }: { pubId: string; close: () => void }) {
  const t = useT();
  const router = useRouter();
  const ui = useUI();
  const { data } = useLive(['bookmarks'], () => listBookmarks(pubId), [pubId]);
  if (data && !data.length) return <EmptyState icon="bookmarks-outline" title={t('reader.noBookmarks')} message={t('reader.noBookmarksMessage')} />;
  return (
    <GlassPanel>
      {(data ?? []).map((b) => (
        <GlassListRow
          key={b.id}
          left={<Dot color={bookmarkColors[b.slot] ?? bookmarkColors[0]} />}
          title={b.title}
          subtitle={b.snippet}
          chevron
          onPress={() => {
            close();
            router.push(readerHref(b.pubId, b.docKey, { block: b.blockIdx }));
          }}
          onLongPress={() =>
            ui.confirm({
              title: t('common.confirmDelete', { name: b.title }),
              confirmLabel: t('common.delete'),
              destructive: true,
              onConfirm: () => deleteBookmark(b.id),
            })
          }
        />
      ))}
    </GlassPanel>
  );
}

export function openBookmarkList(ui: UIApi, pubId: string): void {
  ui.sheet((close) => <BookmarkList pubId={pubId} close={close} />, { title: tNow('personal.bookmarks') });
}
