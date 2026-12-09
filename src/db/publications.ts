import { all, first, run, transaction, getDb } from './client';
import { emitChange } from './events';
import type { Block, DocumentRow, LumenPack, PubKind, Publication } from '@/types';
import { PUB_KINDS } from '@/types';
import { mondayOf } from '@/utils/format';

/* --------------------------------------------------------------- mapping */

interface PubRaw extends Omit<Publication, 'favorite'> {
  favorite: number;
}
const toPub = (r: PubRaw): Publication => ({ ...r, favorite: !!r.favorite });

export type PubSort = 'title' | 'year' | 'symbol' | 'size' | 'frequent' | 'rare';

export interface PubFilter {
  kind?: PubKind;
  kinds?: PubKind[];
  /** Restrict to these languages (empty/undefined = all). */
  langs?: string[];
  favorite?: boolean;
  q?: string;
  sort?: PubSort;
  limit?: number;
}

const SORT_SQL: Record<PubSort, string> = {
  title: 'title COLLATE NOCASE ASC',
  year: 'year DESC, title COLLATE NOCASE ASC',
  symbol: 'id COLLATE NOCASE ASC',
  size: 'size DESC',
  frequent: 'openCount DESC, title COLLATE NOCASE ASC',
  rare: 'openCount ASC, title COLLATE NOCASE ASC',
};

export async function listPublications(f: PubFilter = {}): Promise<Publication[]> {
  const where: string[] = [];
  const params: (string | number)[] = [];
  const kinds = f.kinds ?? (f.kind ? [f.kind] : undefined);
  if (kinds && kinds.length) {
    where.push(`kind IN (${kinds.map(() => '?').join(',')})`);
    params.push(...kinds);
  }
  if (f.langs && f.langs.length) {
    where.push(`lang IN (${f.langs.map(() => '?').join(',')})`);
    params.push(...f.langs);
  }
  if (f.favorite) where.push('favorite = 1');
  if (f.q && f.q.trim()) {
    where.push("(title LIKE ? ESCAPE '\\' OR shortTitle LIKE ? ESCAPE '\\' OR id LIKE ? ESCAPE '\\')");
    const like = '%' + f.q.trim().replace(/[\\%_]/g, (m) => '\\' + m) + '%';
    params.push(like, like, like);
  }
  const sql = `SELECT * FROM Publication ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${
    SORT_SQL[f.sort ?? 'title']
  } ${f.limit ? 'LIMIT ' + Math.floor(f.limit) : ''}`;
  const rows = await all<PubRaw>(sql, params);
  return rows.map(toPub);
}

export async function getPublication(id: string): Promise<Publication | null> {
  const r = await first<PubRaw>('SELECT * FROM Publication WHERE id = ?', [id]);
  return r ? toPub(r) : null;
}

export async function setFavorite(id: string, favorite: boolean): Promise<void> {
  await run('UPDATE Publication SET favorite = ? WHERE id = ?', [favorite ? 1 : 0, id]);
  emitChange('publications');
}

export async function touchPublication(id: string): Promise<void> {
  await run('UPDATE Publication SET openCount = openCount + 1 WHERE id = ?', [id]);
}

export async function deletePublication(id: string): Promise<void> {
  await run('DELETE FROM Publication WHERE id = ?', [id]);
  emitChange('publications', 'documents');
}

export async function publicationLanguages(): Promise<{ lang: string; count: number }[]> {
  return all<{ lang: string; count: number }>(
    'SELECT lang, COUNT(*) AS count FROM Publication GROUP BY lang ORDER BY count DESC, lang ASC',
  );
}

/** Publications whose weekStart is set, newest first (for the Meetings tab). */
export async function listWeeks(): Promise<string[]> {
  const rows = await all<{ weekStart: string }>(
    "SELECT DISTINCT weekStart FROM Publication WHERE weekStart IS NOT NULL AND weekStart <> '' UNION SELECT DISTINCT weekStart FROM Media WHERE weekStart IS NOT NULL AND weekStart <> '' ORDER BY weekStart DESC",
  );
  return rows.map((r) => r.weekStart);
}

/** Publications that belong to the given week (Monday, YYYY-MM-DD). */
export async function listPublicationsForWeek(week: string): Promise<Publication[]> {
  const rows = await all<PubRaw>('SELECT * FROM Publication WHERE weekStart = ? ORDER BY title COLLATE NOCASE ASC', [week]);
  return rows.map(toPub);
}

/* ------------------------------------------------------------- documents */

export async function listDocuments(pubId: string): Promise<DocumentRow[]> {
  return all<DocumentRow>('SELECT * FROM Document WHERE pubId = ? ORDER BY ord ASC', [pubId]);
}

export async function getDocument(id: number): Promise<DocumentRow | null> {
  return first<DocumentRow>('SELECT * FROM Document WHERE id = ?', [id]);
}

export async function getDocumentByKey(pubId: string, key: string): Promise<DocumentRow | null> {
  return first<DocumentRow>('SELECT * FROM Document WHERE pubId = ? AND key = ?', [pubId, key]);
}

export async function getDocumentByBibleRef(pubId: string, book: number, chapter: number): Promise<DocumentRow | null> {
  return first<DocumentRow>('SELECT * FROM Document WHERE pubId = ? AND book = ? AND chapter = ?', [pubId, book, chapter]);
}

interface BlockRaw {
  id: number;
  docId: number;
  idx: number;
  type: Block['type'];
  num: number | null;
  text: string;
  footnotes: string | null;
}

export async function getBlocks(docId: number): Promise<Block[]> {
  const rows = await all<BlockRaw>('SELECT * FROM Block WHERE docId = ? ORDER BY idx ASC', [docId]);
  return rows.map((r) => ({
    ...r,
    footnotes: r.footnotes ? (JSON.parse(r.footnotes) as string[]) : [],
  }));
}

export async function adjacentDocuments(docId: number): Promise<{ prev: DocumentRow | null; next: DocumentRow | null }> {
  const d = await getDocument(docId);
  if (!d) return { prev: null, next: null };
  const prev = await first<DocumentRow>(
    'SELECT * FROM Document WHERE pubId = ? AND ord < ? ORDER BY ord DESC LIMIT 1',
    [d.pubId, d.ord],
  );
  const next = await first<DocumentRow>(
    'SELECT * FROM Document WHERE pubId = ? AND ord > ? ORDER BY ord ASC LIMIT 1',
    [d.pubId, d.ord],
  );
  return { prev, next };
}

/** Bible publications installed, by language preference. */
export async function listBibles(): Promise<Publication[]> {
  return listPublications({ kind: 'bible', sort: 'title' });
}

/* ---------------------------------------------------------------- packs */

const BLOCK_TYPES = ['heading', 'para', 'verse', 'quote', 'list'];

/** Validate unknown JSON as a Lumen pack. Throws an Error with a readable message. */
export function validatePack(x: unknown): LumenPack {
  const fail = (m: string): never => {
    throw new Error('Invalid pack: ' + m);
  };
  if (!x || typeof x !== 'object') return fail('not an object');
  const p = x as Record<string, any>;
  if (p.format !== 'lumen-pack') return fail('"format" must be "lumen-pack"');
  if (p.version !== 1) return fail('unsupported "version"');
  const pub = p.publication;
  if (!pub || typeof pub !== 'object') return fail('missing "publication"');
  if (typeof pub.id !== 'string' || !/^[A-Za-z0-9._-]{1,64}$/.test(pub.id)) return fail('publication.id must match [A-Za-z0-9._-]{1,64}');
  if (typeof pub.title !== 'string' || !pub.title.trim()) return fail('publication.title is required');
  if (!PUB_KINDS.includes(pub.kind)) return fail('publication.kind must be one of ' + PUB_KINDS.join(', '));
  if (typeof pub.lang !== 'string' || !pub.lang) return fail('publication.lang is required');
  if (!Array.isArray(p.documents) || p.documents.length === 0) return fail('"documents" must be a non-empty array');
  p.documents.forEach((d: any, i: number) => {
    if (!d || typeof d.title !== 'string') fail(`documents[${i}].title is required`);
    if (!Array.isArray(d.blocks)) fail(`documents[${i}].blocks must be an array`);
    d.blocks.forEach((b: any, j: number) => {
      if (!b || typeof b.text !== 'string') fail(`documents[${i}].blocks[${j}].text is required`);
      if (!BLOCK_TYPES.includes(b.type)) fail(`documents[${i}].blocks[${j}].type is invalid`);
    });
  });
  if (p.media !== undefined && !Array.isArray(p.media)) return fail('"media" must be an array');
  return p as unknown as LumenPack;
}

export interface InstallMeta {
  source: Publication['source'];
  sourceUrl?: string | null;
  bytes?: number;
}

/**
 * Install (or update) a publication from a pack. User data (notes, marks,
 * bookmarks, history) is keyed by (pubId, docKey) and is therefore preserved.
 */
export async function installPack(pack: LumenPack, meta: InstallMeta): Promise<Publication> {
  const p = pack.publication;
  const weekStart = p.weekStart === 'auto' ? mondayOf() : p.weekStart ?? null;
  const size = meta.bytes ?? JSON.stringify(pack).length;
  const now = Date.now();

  await transaction(async (db) => {
    const prev = await db.getFirstAsync<{ favorite: number; openCount: number; installedAt: number }>(
      'SELECT favorite, openCount, installedAt FROM Publication WHERE id = ?',
      [p.id],
    );
    await db.runAsync(
      `INSERT INTO Publication (id,title,shortTitle,kind,year,lang,description,color,source,sourceUrl,version,size,installedAt,favorite,openCount,weekStart)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET title=excluded.title, shortTitle=excluded.shortTitle, kind=excluded.kind, year=excluded.year,
         lang=excluded.lang, description=excluded.description, color=excluded.color, source=excluded.source, sourceUrl=excluded.sourceUrl,
         version=excluded.version, size=excluded.size, installedAt=excluded.installedAt, weekStart=excluded.weekStart`,
      [
        p.id,
        p.title,
        p.shortTitle ?? p.title,
        p.kind,
        p.year ?? null,
        p.lang,
        p.description ?? '',
        p.color ?? '#6C8CFF',
        meta.source,
        meta.sourceUrl ?? null,
        p.version ?? 1,
        size,
        now,
        prev?.favorite ?? 0,
        prev?.openCount ?? 0,
        weekStart,
      ],
    );
    await db.runAsync('DELETE FROM Document WHERE pubId = ?', [p.id]);

    const insDoc = await db.prepareAsync(
      'INSERT INTO Document (pubId,key,ord,title,kind,book,chapter,grp) VALUES (?,?,?,?,?,?,?,?)',
    );
    const insBlock = await db.prepareAsync(
      'INSERT INTO Block (docId,idx,type,num,text,footnotes) VALUES (?,?,?,?,?,?)',
    );
    try {
      const usedKeys = new Set<string>();
      for (let i = 0; i < pack.documents.length; i++) {
        const d = pack.documents[i];
        let key = d.key ?? (d.book != null && d.chapter != null ? `b${d.book}c${d.chapter}` : String(i + 1));
        while (usedKeys.has(key)) key += '_';
        usedKeys.add(key);
        const r = await insDoc.executeAsync([
          p.id,
          key,
          i,
          d.title,
          d.kind ?? (d.book != null ? 'chapter' : 'article'),
          d.book ?? null,
          d.chapter ?? null,
          d.group ?? null,
        ]);
        const docId = r.lastInsertRowId;
        for (let j = 0; j < d.blocks.length; j++) {
          const b = d.blocks[j];
          await insBlock.executeAsync([
            docId,
            j,
            b.type,
            b.num ?? null,
            b.text,
            b.footnotes && b.footnotes.length ? JSON.stringify(b.footnotes) : null,
          ]);
        }
      }
    } finally {
      await insDoc.finalizeAsync();
      await insBlock.finalizeAsync();
    }

    for (const m of pack.media ?? []) {
      await db.runAsync(
        `INSERT INTO Media (id,pubId,kind,title,url,thumb,durationMs,size,lang,grp,weekStart,localUri,addedAt)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,NULL,?)
         ON CONFLICT(id) DO UPDATE SET pubId=excluded.pubId, kind=excluded.kind, title=excluded.title, url=excluded.url,
           thumb=excluded.thumb, durationMs=excluded.durationMs, size=excluded.size, lang=excluded.lang, grp=excluded.grp, weekStart=excluded.weekStart`,
        [
          m.id,
          p.id,
          m.kind,
          m.title,
          m.url,
          m.thumb ?? null,
          m.durationMs ?? 0,
          m.size ?? 0,
          m.lang ?? p.lang,
          m.group ?? null,
          m.weekStart ?? weekStart,
          now,
        ],
      );
    }
  });

  emitChange('publications', 'documents', 'media');
  const out = await getPublication(p.id);
  if (!out) throw new Error('Install failed');
  return out;
}
