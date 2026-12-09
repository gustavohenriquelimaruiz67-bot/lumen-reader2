import { getMedia, getPlaylist, listItems, listMedia } from '@/db/playlists';
import type { EndAction, MediaKind } from '@/types';
import { t } from '@/i18n';

export interface QueueItem {
  key: string;
  kind: MediaKind;
  title: string;
  /** What the player loads: the downloaded file when there is one, otherwise the remote URL. */
  uri: string;
  isLocal: boolean;
  durationMs: number;
  startMs: number;
  endMs: number;
  endAction: EndAction | null;
  mediaId: string | null;
}

export interface Queue {
  title: string;
  items: QueueItem[];
}

export interface QueueParams {
  mediaId?: string;
  playlistId?: number;
  week?: string;
}

const isLocalUri = (u: string) => /^(file|content):/i.test(u);

/** Build the play queue for the player route (single media, playlist or the media of a week). */
export async function buildQueue(p: QueueParams): Promise<Queue> {
  if (p.playlistId != null) {
    const pl = await getPlaylist(p.playlistId);
    const items = await listItems(p.playlistId);
    const out: QueueItem[] = [];
    for (const it of items) {
      let uri = it.uri;
      // Prefer the downloaded copy of library media over the stored URL.
      if (it.mediaId) {
        const m = await getMedia(it.mediaId);
        if (m) uri = m.localUri ?? m.url;
      }
      out.push({
        key: `i${it.id}`,
        kind: it.kind,
        title: it.title,
        uri,
        isLocal: isLocalUri(uri),
        durationMs: it.durationMs,
        startMs: it.startMs,
        endMs: it.endMs,
        endAction: it.endAction,
        mediaId: it.mediaId,
      });
    }
    return { title: pl?.name ?? t('media.playlist'), items: out };
  }
  if (p.week) {
    const list = (await listMedia({ weekStart: p.week, sort: 'title' })).filter((m) => m.kind !== 'image');
    return {
      title: t('meetings.week'),
      items: list.map((m) => ({
        key: `m${m.id}`,
        kind: m.kind,
        title: m.title,
        uri: m.localUri ?? m.url,
        isLocal: !!m.localUri,
        durationMs: m.durationMs,
        startMs: 0,
        endMs: 0,
        endAction: null,
        mediaId: m.id,
      })),
    };
  }
  if (p.mediaId) {
    const m = await getMedia(p.mediaId);
    if (!m) return { title: '', items: [] };
    return {
      title: m.title,
      items: [
        {
          key: `m${m.id}`,
          kind: m.kind,
          title: m.title,
          uri: m.localUri ?? m.url,
          isLocal: !!m.localUri,
          durationMs: m.durationMs,
          startMs: 0,
          endMs: 0,
          endAction: null,
          mediaId: m.id,
        },
      ],
    };
  }
  return { title: '', items: [] };
}
