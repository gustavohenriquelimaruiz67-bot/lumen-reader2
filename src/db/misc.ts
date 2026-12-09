// News, daily entries, global search and search history.
import { all, first, run, transaction, likeEscape } from './client';
import { emitChange } from './events';
import type { CatalogDaily, CatalogNews, MediaRow, NewsRow, Note, Publication } from '@/types';
import { listNotes } from './user';
import { listMedia } from './playlists';
import { listPublications } from './publications';

/* ----------------------------------------------------------------- news */

interface NewsRaw extends Omit<NewsRow, 'read'> {
  read: number;
}

export async function listNews(): Promise<NewsRow[]> {
  const rows = await all<NewsRaw>('SELECT * FROM News ORDER BY date DESC, id DESC');
  return rows.map((r) => ({ ...r, read: !!r.read }));
}

export async function unreadNewsCount(): Promise<number> {
  const r = await first<{ n: number }>('SELECT COUNT(*) AS n FROM News WHERE read = 0');
  return r?.n ?? 0;
}

export async function markNewsRead(id?: string): Promise<void> {
  if (id) await run('UPDATE News SET read = 1 WHERE id = ?', [id]);
  else await run('UPDATE News SET read = 1');
  emitChange('news');
}

export async function upsertNews(items: CatalogNews[]): Promise<void> {
  if (!items.length) return;
  await transaction(async (db) => {
    for (const n of items) {
      await db.runAsync(
        `INSERT INTO News (id, title, body, url, date, read) VALUES (?,?,?,?,?,0)
         ON CONFLICT(id) DO UPDATE SET title = excluded.title, body = excluded.body, url = excluded.url, date = excluded.date`,
        [n.id, n.title, n.body ?? '', n.url ?? null, n.date],
      );
    }
  });
  emitChange('news');
}

/* ---------------------------------------------------------------- daily */

/** Entries may be keyed "YYYY-MM-DD" (specific year) or "MM-DD" (every year). */
export async function upsertDaily(items: CatalogDaily[]): Promise<void> {
  if (!items.length) return;
  await transaction(async (db) => {
    for (const d of items) {
      await db.runAsync(
        `INSERT INTO DailyEntry (date, ref, text) VALUES (?,?,?)
         ON CONFLICT(date) DO UPDATE SET ref = excluded.ref, text = excluded.text`,
        [d.date, d.ref, d.text],
      );
    }
  });
  emitChange('daily');
}

export async function getDaily(iso: string): Promise<{ date: string; ref: string; text: string } | null> {
  const exact = await first<{ date: string; ref: string; text: string }>('SELECT * FROM DailyEntry WHERE date = ?', [iso]);
  if (exact) return exact;
  return first<{ date: string; ref: string; text: string }>('SELECT * FROM DailyEntry WHERE date = ?', [iso.slice(5)]);
}

export async function dailyCount(): Promise<number> {
  const r = await first<{ n: number }>('SELECT COUNT(*) AS n FROM DailyEntry');
  return r?.n ?? 0;
}

/* --------------------------------------------------------------- search */

export interface SearchHit {
  pubId: string;
  pubTitle: string;
  docKey: string;
  docTitle: string;
  blockIdx: number;
  num: number | null;
  text: string;
}

export interface SearchResults {
  query: string;
  publications: Publication[];
  hits: SearchHit[];
  notes: Note[];
  media: MediaRow[];
}

export async function searchAll(q: string, opts: { pubId?: string } = {}): Promise<SearchResults> {
  const query = q.trim();
  const empty: SearchResults = { query, publications: [], hits: [], notes: [], media: [] };
  if (query.length < 2) return empty;
  const like = '%' + likeEscape(query) + '%';
  const params: (string | number)[] = [like];
  let scope = '';
  if (opts.pubId) {
    scope = 'AND p.id = ?';
    params.push(opts.pubId);
  }
  const [hits, publications, notes, media] = await Promise.all([
    all<SearchHit>(
      `SELECT p.id AS pubId, p.title AS pubTitle, d.key AS docKey, d.title AS docTitle, b.idx AS blockIdx, b.num AS num, b.text AS text
       FROM Block b JOIN Document d ON d.id = b.docId JOIN Publication p ON p.id = d.pubId
       WHERE b.text LIKE ? ESCAPE '\\' ${scope}
       ORDER BY p.title COLLATE NOCASE, d.ord, b.idx LIMIT 150`,
      params,
    ),
    opts.pubId ? Promise.resolve([] as Publication[]) : listPublications({ q: query, limit: 20 }),
    opts.pubId ? Promise.resolve([] as Note[]) : listNotes({ q: query, limit: 30 }),
    opts.pubId ? Promise.resolve([] as MediaRow[]) : listMedia({ q: query }),
  ]);
  return { query, publications, hits, notes, media: media.slice(0, 30) };
}

export async function recordSearch(q: string): Promise<void> {
  const clean = q.trim();
  if (clean.length < 2) return;
  await run(
    'INSERT INTO SearchHistory (query, at) VALUES (?, ?) ON CONFLICT(query) DO UPDATE SET at = excluded.at',
    [clean, Date.now()],
  );
  await run('DELETE FROM SearchHistory WHERE id NOT IN (SELECT id FROM SearchHistory ORDER BY at DESC LIMIT 30)');
  emitChange('search');
}

export async function listSearchHistory(limit = 10): Promise<string[]> {
  const rows = await all<{ query: string }>('SELECT query FROM SearchHistory ORDER BY at DESC LIMIT ?', [limit]);
  return rows.map((r) => r.query);
}

export async function clearSearchHistory(): Promise<void> {
  await run('DELETE FROM SearchHistory');
  emitChange('search');
}
