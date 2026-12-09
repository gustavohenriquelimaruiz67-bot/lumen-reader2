// User data: highlights, bookmarks, notes, tags and history.
import { all, first, run, transaction, likeEscape } from './client';
import type { Param } from './client';
import { emitChange } from './events';
import type { BookmarkRow, HistoryRow, Location, Mark, Note, Tag } from '@/types';
import { uid } from '@/utils/format';

/* ---------------------------------------------------------------- marks */

export async function listMarks(pubId: string, docKey: string): Promise<Mark[]> {
  return all<Mark>('SELECT * FROM UserMark WHERE pubId = ? AND docKey = ?', [pubId, docKey]);
}

export async function setMark(pubId: string, docKey: string, blockIdx: number, color: number): Promise<void> {
  await run(
    `INSERT INTO UserMark (pubId, docKey, blockIdx, color, createdAt) VALUES (?,?,?,?,?)
     ON CONFLICT(pubId, docKey, blockIdx) DO UPDATE SET color = excluded.color`,
    [pubId, docKey, blockIdx, color, Date.now()],
  );
  emitChange('marks');
}

export async function removeMark(pubId: string, docKey: string, blockIdx: number): Promise<void> {
  await run('DELETE FROM UserMark WHERE pubId = ? AND docKey = ? AND blockIdx = ?', [pubId, docKey, blockIdx]);
  emitChange('marks');
}

/* ------------------------------------------------------------ bookmarks */

export async function listBookmarks(pubId?: string): Promise<BookmarkRow[]> {
  if (pubId) return all<BookmarkRow>('SELECT * FROM Bookmark WHERE pubId = ? ORDER BY slot ASC', [pubId]);
  return all<BookmarkRow>('SELECT * FROM Bookmark ORDER BY pubId ASC, slot ASC');
}

export async function saveBookmark(loc: Location, slot: number, title: string, snippet: string): Promise<void> {
  await run(
    `INSERT INTO Bookmark (pubId, docKey, blockIdx, slot, title, snippet, createdAt) VALUES (?,?,?,?,?,?,?)
     ON CONFLICT(pubId, slot) DO UPDATE SET docKey = excluded.docKey, blockIdx = excluded.blockIdx,
       title = excluded.title, snippet = excluded.snippet, createdAt = excluded.createdAt`,
    [loc.pubId, loc.docKey, loc.blockIdx ?? 0, slot, title, snippet, Date.now()],
  );
  emitChange('bookmarks');
}

export async function deleteBookmark(id: number): Promise<void> {
  await run('DELETE FROM Bookmark WHERE id = ?', [id]);
  emitChange('bookmarks');
}

/* ---------------------------------------------------------------- notes */

interface NoteRaw {
  id: number;
  guid: string;
  pubId: string | null;
  docKey: string | null;
  blockIdx: number | null;
  title: string;
  content: string;
  color: number;
  createdAt: number;
  updatedAt: number;
}

const toNote = (r: NoteRaw): Note => ({ ...r, pubId: r.pubId ?? '', docKey: r.docKey ?? '', blockIdx: r.blockIdx });

export function noteHasLocation(n: Pick<Note, 'pubId' | 'docKey'>): boolean {
  return !!n.pubId && !!n.docKey;
}

export interface NoteFilter {
  q?: string;
  tagId?: number;
  pubId?: string;
  docKey?: string;
  limit?: number;
}

async function attachTags(notes: Note[]): Promise<Note[]> {
  if (!notes.length) return notes;
  const ids = notes.map((n) => n.id);
  const rows = await all<{ noteId: number; id: number; name: string; createdAt: number }>(
    `SELECT m.noteId AS noteId, t.id AS id, t.name AS name, t.createdAt AS createdAt
     FROM TagMap m JOIN Tag t ON t.id = m.tagId
     WHERE m.noteId IN (${ids.map(() => '?').join(',')}) ORDER BY t.name COLLATE NOCASE`,
    ids,
  );
  const by = new Map<number, Tag[]>();
  for (const r of rows) {
    const list = by.get(r.noteId) ?? [];
    list.push({ id: r.id, name: r.name, createdAt: r.createdAt });
    by.set(r.noteId, list);
  }
  return notes.map((n) => ({ ...n, tags: by.get(n.id) ?? [] }));
}

export async function listNotes(f: NoteFilter = {}): Promise<Note[]> {
  const where: string[] = [];
  const params: Param[] = [];
  if (f.q && f.q.trim()) {
    const like = '%' + likeEscape(f.q.trim()) + '%';
    where.push("(n.title LIKE ? ESCAPE '\\' OR n.content LIKE ? ESCAPE '\\')");
    params.push(like, like);
  }
  if (f.tagId != null) {
    where.push('EXISTS (SELECT 1 FROM TagMap m WHERE m.noteId = n.id AND m.tagId = ?)');
    params.push(f.tagId);
  }
  if (f.pubId) {
    where.push('n.pubId = ?');
    params.push(f.pubId);
  }
  if (f.docKey) {
    where.push('n.docKey = ?');
    params.push(f.docKey);
  }
  const sql = `SELECT n.* FROM Note n ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
               ORDER BY n.updatedAt DESC ${f.limit ? 'LIMIT ' + Math.floor(f.limit) : ''}`;
  const rows = await all<NoteRaw>(sql, params);
  return attachTags(rows.map(toNote));
}

export async function getNote(id: number): Promise<Note | null> {
  const r = await first<NoteRaw>('SELECT * FROM Note WHERE id = ?', [id]);
  if (!r) return null;
  return (await attachTags([toNote(r)]))[0];
}

export interface NoteInput {
  loc?: Location | null;
  title: string;
  content: string;
  color: number;
  tagIds?: number[];
}

export async function createNote(input: NoteInput): Promise<number> {
  const now = Date.now();
  const r = await run(
    `INSERT INTO Note (guid, pubId, docKey, blockIdx, title, content, color, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?)`,
    [
      uid(),
      input.loc?.pubId ?? null,
      input.loc?.docKey ?? null,
      input.loc?.blockIdx ?? null,
      input.title,
      input.content,
      input.color,
      now,
      now,
    ],
  );
  if (input.tagIds && input.tagIds.length) await setNoteTags(r.lastInsertRowId, input.tagIds, false);
  emitChange('notes', 'tags');
  return r.lastInsertRowId;
}

export async function updateNote(id: number, patch: Partial<Pick<NoteInput, 'title' | 'content' | 'color'>> & { tagIds?: number[] }): Promise<void> {
  const sets: string[] = [];
  const params: Param[] = [];
  if (patch.title !== undefined) (sets.push('title = ?'), params.push(patch.title));
  if (patch.content !== undefined) (sets.push('content = ?'), params.push(patch.content));
  if (patch.color !== undefined) (sets.push('color = ?'), params.push(patch.color));
  sets.push('updatedAt = ?');
  params.push(Date.now(), id);
  await run(`UPDATE Note SET ${sets.join(', ')} WHERE id = ?`, params);
  if (patch.tagIds) await setNoteTags(id, patch.tagIds, false);
  emitChange('notes', 'tags');
}

export async function deleteNote(id: number): Promise<void> {
  await run('DELETE FROM Note WHERE id = ?', [id]);
  emitChange('notes', 'tags');
}

/* ----------------------------------------------------------------- tags */

export async function listTags(): Promise<Tag[]> {
  return all<Tag>(
    `SELECT t.id AS id, t.name AS name, t.createdAt AS createdAt,
            (SELECT COUNT(*) FROM TagMap m WHERE m.tagId = t.id) AS noteCount
     FROM Tag t ORDER BY t.name COLLATE NOCASE ASC`,
  );
}

export async function getTag(id: number): Promise<Tag | null> {
  return first<Tag>(
    `SELECT t.id AS id, t.name AS name, t.createdAt AS createdAt,
            (SELECT COUNT(*) FROM TagMap m WHERE m.tagId = t.id) AS noteCount
     FROM Tag t WHERE t.id = ?`,
    [id],
  );
}

/** Returns the id of the existing tag with this name (case-insensitive) or creates it. */
export async function createTag(name: string): Promise<number> {
  const clean = name.trim();
  if (!clean) throw new Error('empty');
  const existing = await first<{ id: number }>('SELECT id FROM Tag WHERE name = ? COLLATE NOCASE', [clean]);
  if (existing) return existing.id;
  const r = await run('INSERT INTO Tag (name, createdAt) VALUES (?, ?)', [clean, Date.now()]);
  emitChange('tags');
  return r.lastInsertRowId;
}

export async function renameTag(id: number, name: string): Promise<void> {
  const clean = name.trim();
  if (!clean) throw new Error('empty');
  const clash = await first<{ id: number }>('SELECT id FROM Tag WHERE name = ? COLLATE NOCASE AND id <> ?', [clean, id]);
  if (clash) throw new Error('exists');
  await run('UPDATE Tag SET name = ? WHERE id = ?', [clean, id]);
  emitChange('tags', 'notes');
}

export async function deleteTag(id: number): Promise<void> {
  await run('DELETE FROM Tag WHERE id = ?', [id]);
  emitChange('tags', 'notes');
}

export async function setNoteTags(noteId: number, tagIds: number[], notify = true): Promise<void> {
  await transaction(async (db) => {
    await db.runAsync('DELETE FROM TagMap WHERE noteId = ?', [noteId]);
    for (const tagId of Array.from(new Set(tagIds))) {
      await db.runAsync('INSERT OR IGNORE INTO TagMap (tagId, noteId) VALUES (?, ?)', [tagId, noteId]);
    }
  });
  if (notify) emitChange('tags', 'notes');
}

/* -------------------------------------------------------------- history */

export async function addHistory(loc: Location, title: string): Promise<void> {
  await transaction(async (db) => {
    await db.runAsync('DELETE FROM History WHERE pubId = ? AND docKey = ?', [loc.pubId, loc.docKey]);
    await db.runAsync('INSERT INTO History (pubId, docKey, blockIdx, title, openedAt) VALUES (?,?,?,?,?)', [
      loc.pubId,
      loc.docKey,
      loc.blockIdx ?? null,
      title,
      Date.now(),
    ]);
    await db.runAsync('DELETE FROM History WHERE id NOT IN (SELECT id FROM History ORDER BY openedAt DESC LIMIT 200)');
  });
  emitChange('history');
}

export async function listHistory(limit = 100): Promise<HistoryRow[]> {
  return all<HistoryRow>('SELECT * FROM History ORDER BY openedAt DESC LIMIT ?', [limit]);
}

export async function clearHistory(): Promise<void> {
  await run('DELETE FROM History');
  emitChange('history');
}
