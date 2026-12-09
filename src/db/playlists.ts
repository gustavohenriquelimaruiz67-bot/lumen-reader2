// Playlists, playlist items and the media library.
import { all, first, run, transaction, likeEscape } from './client';
import type { Param } from './client';
import { emitChange } from './events';
import type { EndAction, MediaKind, MediaRow, Playlist, PlaylistItem } from '@/types';
import { uid } from '@/utils/format';

/* ------------------------------------------------------------- playlists */

export async function listPlaylists(): Promise<Playlist[]> {
  return all<Playlist>(
    `SELECT p.id AS id, p.name AS name, p.createdAt AS createdAt, p.updatedAt AS updatedAt,
            (SELECT COUNT(*) FROM PlaylistItem i WHERE i.playlistId = p.id) AS itemCount,
            (SELECT COALESCE(SUM(CASE WHEN i.endMs > i.startMs THEN i.endMs - i.startMs ELSE i.durationMs END), 0)
               FROM PlaylistItem i WHERE i.playlistId = p.id) AS durationMs,
            (SELECT i.thumb FROM PlaylistItem i WHERE i.playlistId = p.id AND i.thumb IS NOT NULL ORDER BY i.ord LIMIT 1) AS thumb
     FROM Playlist p ORDER BY p.updatedAt DESC`,
  );
}

export async function getPlaylist(id: number): Promise<Playlist | null> {
  return first<Playlist>('SELECT * FROM Playlist WHERE id = ?', [id]);
}

export async function createPlaylist(name: string): Promise<number> {
  const now = Date.now();
  const r = await run('INSERT INTO Playlist (name, createdAt, updatedAt) VALUES (?,?,?)', [name.trim(), now, now]);
  emitChange('playlists');
  return r.lastInsertRowId;
}

export async function renamePlaylist(id: number, name: string): Promise<void> {
  await run('UPDATE Playlist SET name = ?, updatedAt = ? WHERE id = ?', [name.trim(), Date.now(), id]);
  emitChange('playlists');
}

export async function deletePlaylist(id: number): Promise<void> {
  await run('DELETE FROM Playlist WHERE id = ?', [id]);
  emitChange('playlists');
}

async function touch(id: number): Promise<void> {
  await run('UPDATE Playlist SET updatedAt = ? WHERE id = ?', [Date.now(), id]);
}

/* ------------------------------------------------------------------ items */

export async function listItems(playlistId: number): Promise<PlaylistItem[]> {
  return all<PlaylistItem>('SELECT * FROM PlaylistItem WHERE playlistId = ? ORDER BY ord ASC', [playlistId]);
}

export type NewItem = Omit<PlaylistItem, 'id' | 'playlistId' | 'ord'>;

export async function addItem(playlistId: number, item: NewItem): Promise<number> {
  const next = await first<{ n: number }>('SELECT COALESCE(MAX(ord), -1) + 1 AS n FROM PlaylistItem WHERE playlistId = ?', [playlistId]);
  const r = await run(
    `INSERT INTO PlaylistItem (playlistId, ord, kind, title, uri, thumb, durationMs, startMs, endMs, endAction, mediaId)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [
      playlistId,
      next?.n ?? 0,
      item.kind,
      item.title,
      item.uri,
      item.thumb,
      item.durationMs,
      item.startMs,
      item.endMs,
      item.endAction,
      item.mediaId,
    ],
  );
  await touch(playlistId);
  emitChange('playlists');
  return r.lastInsertRowId;
}

export function mediaToItem(m: MediaRow): NewItem {
  return {
    kind: m.kind,
    title: m.title,
    uri: m.localUri ?? m.url,
    thumb: m.thumb,
    durationMs: m.durationMs,
    startMs: 0,
    endMs: 0,
    endAction: null,
    mediaId: m.id,
  };
}

export async function addMediaToPlaylist(playlistId: number, m: MediaRow): Promise<void> {
  await addItem(playlistId, mediaToItem(m));
}

export async function updateItem(
  id: number,
  patch: Partial<Pick<PlaylistItem, 'title' | 'startMs' | 'endMs' | 'endAction'>>,
): Promise<void> {
  const sets: string[] = [];
  const params: Param[] = [];
  for (const k of ['title', 'startMs', 'endMs', 'endAction'] as const) {
    if (patch[k] !== undefined) {
      sets.push(`${k} = ?`);
      params.push(patch[k] as Param);
    }
  }
  if (!sets.length) return;
  params.push(id);
  await run(`UPDATE PlaylistItem SET ${sets.join(', ')} WHERE id = ?`, params);
  emitChange('playlists');
}

export async function removeItem(id: number): Promise<void> {
  const it = await first<{ playlistId: number }>('SELECT playlistId FROM PlaylistItem WHERE id = ?', [id]);
  await run('DELETE FROM PlaylistItem WHERE id = ?', [id]);
  if (it) {
    await renumber(it.playlistId);
    await touch(it.playlistId);
  }
  emitChange('playlists');
}

async function renumber(playlistId: number): Promise<void> {
  const rows = await all<{ id: number }>('SELECT id FROM PlaylistItem WHERE playlistId = ? ORDER BY ord ASC, id ASC', [playlistId]);
  await transaction(async (db) => {
    for (let i = 0; i < rows.length; i++) await db.runAsync('UPDATE PlaylistItem SET ord = ? WHERE id = ?', [i, rows[i].id]);
  });
}

/** Persist a new order (ids in their final order). */
export async function reorderItems(playlistId: number, orderedIds: number[]): Promise<void> {
  await transaction(async (db) => {
    for (let i = 0; i < orderedIds.length; i++) {
      await db.runAsync('UPDATE PlaylistItem SET ord = ? WHERE id = ? AND playlistId = ?', [i, orderedIds[i], playlistId]);
    }
  });
  await touch(playlistId);
  emitChange('playlists');
}

export async function moveItem(playlistId: number, id: number, dir: -1 | 1): Promise<void> {
  const items = await listItems(playlistId);
  const i = items.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= items.length) return;
  const ids = items.map((x) => x.id);
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await reorderItems(playlistId, ids);
}

export async function duplicateItem(id: number): Promise<void> {
  const it = await first<PlaylistItem>('SELECT * FROM PlaylistItem WHERE id = ?', [id]);
  if (!it) return;
  const { id: _id, playlistId, ord: _ord, ...rest } = it;
  await addItem(playlistId, rest);
}

/* ----------------------------------------------------- import / export */

export interface PlaylistFile {
  format: 'lumen-playlist';
  version: 1;
  name: string;
  items: Pick<PlaylistItem, 'kind' | 'title' | 'uri' | 'thumb' | 'durationMs' | 'startMs' | 'endMs' | 'endAction'>[];
}

export async function exportPlaylist(id: number): Promise<string> {
  const p = await getPlaylist(id);
  if (!p) throw new Error('not found');
  const items = await listItems(id);
  const file: PlaylistFile = {
    format: 'lumen-playlist',
    version: 1,
    name: p.name,
    items: items.map((i) => ({
      kind: i.kind,
      title: i.title,
      uri: i.uri,
      thumb: i.thumb,
      durationMs: i.durationMs,
      startMs: i.startMs,
      endMs: i.endMs,
      endAction: i.endAction,
    })),
  };
  return JSON.stringify(file, null, 2);
}

export function isPlaylistFile(x: unknown): x is PlaylistFile {
  const p = x as PlaylistFile | null;
  return !!p && typeof p === 'object' && p.format === 'lumen-playlist' && Array.isArray(p.items) && typeof p.name === 'string';
}

export async function importPlaylist(file: PlaylistFile): Promise<number> {
  const id = await createPlaylist(file.name || 'Playlist');
  const kinds: MediaKind[] = ['audio', 'video', 'image'];
  for (const it of file.items) {
    if (!it || typeof it.uri !== 'string' || !kinds.includes(it.kind)) continue;
    await addItem(id, {
      kind: it.kind,
      title: String(it.title ?? ''),
      uri: it.uri,
      thumb: it.thumb ?? null,
      durationMs: Number(it.durationMs) || 0,
      startMs: Number(it.startMs) || 0,
      endMs: Number(it.endMs) || 0,
      endAction: (['continue', 'stop', 'freeze'] as EndAction[]).includes(it.endAction as EndAction) ? it.endAction : null,
      mediaId: null,
    });
  }
  return id;
}

/* ---------------------------------------------------------------- media */

export interface MediaFilter {
  kind?: MediaKind;
  kinds?: MediaKind[];
  q?: string;
  weekStart?: string;
  pubId?: string;
  downloaded?: boolean;
  langs?: string[];
  sort?: 'title' | 'recent' | 'size' | 'duration';
}

const MEDIA_SORT: Record<NonNullable<MediaFilter['sort']>, string> = {
  title: 'title COLLATE NOCASE ASC',
  recent: 'addedAt DESC',
  size: 'size DESC',
  duration: 'durationMs DESC',
};

export async function listMedia(f: MediaFilter = {}): Promise<MediaRow[]> {
  const where: string[] = [];
  const params: Param[] = [];
  const kinds = f.kinds ?? (f.kind ? [f.kind] : undefined);
  if (kinds && kinds.length) {
    where.push(`kind IN (${kinds.map(() => '?').join(',')})`);
    params.push(...kinds);
  }
  if (f.q && f.q.trim()) {
    where.push("title LIKE ? ESCAPE '\\'");
    params.push('%' + likeEscape(f.q.trim()) + '%');
  }
  if (f.weekStart) (where.push('weekStart = ?'), params.push(f.weekStart));
  if (f.pubId) (where.push('pubId = ?'), params.push(f.pubId));
  if (f.downloaded) where.push('localUri IS NOT NULL');
  if (f.langs && f.langs.length) {
    where.push(`lang IN (${f.langs.map(() => '?').join(',')})`);
    params.push(...f.langs);
  }
  return all<MediaRow>(
    `SELECT * FROM Media ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${MEDIA_SORT[f.sort ?? 'title']}`,
    params,
  );
}

export async function getMedia(id: string): Promise<MediaRow | null> {
  return first<MediaRow>('SELECT * FROM Media WHERE id = ?', [id]);
}

export interface NewMedia {
  kind: MediaKind;
  title: string;
  url: string;
  localUri?: string | null;
  thumb?: string | null;
  durationMs?: number;
  size?: number;
  lang?: string;
}

export async function addMedia(m: NewMedia): Promise<MediaRow> {
  const id = 'u-' + uid();
  await run(
    `INSERT INTO Media (id,pubId,kind,title,url,thumb,durationMs,size,lang,grp,weekStart,localUri,addedAt)
     VALUES (?,NULL,?,?,?,?,?,?,?,NULL,NULL,?,?)`,
    [id, m.kind, m.title, m.url, m.thumb ?? null, m.durationMs ?? 0, m.size ?? 0, m.lang ?? 'pt', m.localUri ?? null, Date.now()],
  );
  emitChange('media');
  const row = await getMedia(id);
  if (!row) throw new Error('insert failed');
  return row;
}

export async function setMediaLocal(id: string, localUri: string | null, size?: number): Promise<void> {
  if (size != null) await run('UPDATE Media SET localUri = ?, size = ? WHERE id = ?', [localUri, size, id]);
  else await run('UPDATE Media SET localUri = ? WHERE id = ?', [localUri, id]);
  emitChange('media');
}

export async function setMediaDuration(id: string, durationMs: number): Promise<void> {
  await run('UPDATE Media SET durationMs = ? WHERE id = ? AND durationMs = 0', [Math.round(durationMs), id]);
}

export async function renameMedia(id: string, title: string): Promise<void> {
  await run('UPDATE Media SET title = ? WHERE id = ?', [title.trim(), id]);
  emitChange('media');
}

export async function deleteMedia(id: string): Promise<void> {
  await run('DELETE FROM Media WHERE id = ?', [id]);
  emitChange('media', 'playlists');
}
