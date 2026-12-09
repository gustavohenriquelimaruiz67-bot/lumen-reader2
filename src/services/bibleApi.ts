// Bible text from the free public service https://bible-api.com (public-domain / open translations).
//
// The service asks clients not to download a whole Bible and limits requests to
// 15 per 30 seconds per IP. We therefore create the book/chapter structure locally
// (it is static knowledge) and fetch each chapter only when the user opens it,
// one request at a time with a minimum spacing, then keep it in SQLite.
import { transaction, run } from '@/db/client';
import { emitChange } from '@/db/events';
import { getPublication } from '@/db/publications';
import type { Block, DocumentRow, Publication } from '@/types';
import { BIBLE_BOOKS, TOTAL_CHAPTERS, bookByNumber } from '@/data/bibleBooks';
import { AppError, assertNetwork, fetchJson, sleep } from './network';
import { t } from '@/i18n';

export interface BibleSource {
  /** Translation identifier understood by bible-api.com. */
  id: string;
  name: string;
  lang: 'pt' | 'en';
  note: string;
}

export const BIBLE_SOURCES: BibleSource[] = [
  { id: 'arc1911', name: 'Almeida Revista e Corrigida (1911)', lang: 'pt', note: 'Domínio público' },
  { id: 'blivre', name: 'Bíblia Livre', lang: 'pt', note: 'Licença livre' },
  { id: 'web', name: 'World English Bible', lang: 'en', note: 'Public domain' },
  { id: 'kjv', name: 'King James Version', lang: 'en', note: 'Public domain' },
];

const PREFIX = 'bibleapi.';
export const bibleApiPubId = (translationId: string) => PREFIX + translationId;
export const isBibleApiPub = (pubId: string) => pubId.startsWith(PREFIX);

const COLORS: Record<string, string> = { pt: '#5B7CFA', en: '#2FBFA6' };

/** Create (once) a Bible publication with all 1,189 chapters, empty until opened. */
export async function addBibleTranslation(src: { id: string; name: string; lang: 'pt' | 'en' }): Promise<Publication> {
  const id = bibleApiPubId(src.id);
  const now = Date.now();
  await transaction(async (db) => {
    await db.runAsync(
      `INSERT INTO Publication (id,title,shortTitle,kind,year,lang,description,color,source,sourceUrl,version,size,installedAt,favorite,openCount,weekStart)
       VALUES (?,?,?,?,NULL,?,?,?,'remote',?,1,0,?,0,0,NULL)
       ON CONFLICT(id) DO NOTHING`,
      [
        id,
        src.name,
        src.id.toUpperCase(),
        'bible',
        src.lang,
        'bible-api.com',
        COLORS[src.lang] ?? '#6C8CFF',
        'https://bible-api.com/',
        now,
      ],
    );
    const have = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM Document WHERE pubId = ?', [id]);
    if ((have?.n ?? 0) >= TOTAL_CHAPTERS) return;
    await db.runAsync('DELETE FROM Document WHERE pubId = ?', [id]);
    const stmt = await db.prepareAsync(
      'INSERT INTO Document (pubId,key,ord,title,kind,book,chapter,grp) VALUES (?,?,?,?,?,?,?,?)',
    );
    try {
      let ord = 0;
      for (const b of BIBLE_BOOKS) {
        const name = src.lang === 'pt' ? b.pt : b.en;
        for (let c = 1; c <= b.chapters; c++) {
          await stmt.executeAsync([id, `b${b.n}c${c}`, ord++, `${name} ${c}`, 'chapter', b.n, c, b.testament]);
        }
      }
    } finally {
      await stmt.finalizeAsync();
    }
  });
  emitChange('publications', 'documents');
  const p = await getPublication(id);
  if (!p) throw new AppError(t('common.error'));
  return p;
}

/* --------------------------------------------------------- chapter fetch */

let chain: Promise<unknown> = Promise.resolve();
let lastRequestAt = 0;
const MIN_SPACING_MS = 2200; // keeps us far below 15 requests / 30 s

function queued<T>(fn: () => Promise<T>): Promise<T> {
  const job = chain.then(async () => {
    const wait = lastRequestAt + MIN_SPACING_MS - Date.now();
    if (wait > 0) await sleep(wait);
    try {
      return await fn();
    } finally {
      lastRequestAt = Date.now();
    }
  });
  chain = job.catch(() => undefined);
  return job;
}

interface ApiVerse {
  verse?: number;
  text?: string;
}
interface ApiChapter {
  verses?: ApiVerse[];
}

function clean(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

async function requestChapter(translation: string, usfm: string, bookEn: string, chapter: number): Promise<ApiVerse[]> {
  const primary = `https://bible-api.com/data/${encodeURIComponent(translation)}/${usfm}/${chapter}`;
  try {
    const d = await fetchJson<ApiChapter>(primary);
    if (Array.isArray(d.verses) && d.verses.length) return d.verses;
  } catch {
    // Fall through to the alternative endpoint (book-name based).
  }
  const fallback = `https://bible-api.com/${encodeURIComponent(bookEn + ' ' + chapter)}?translation=${encodeURIComponent(translation)}`;
  const d2 = await fetchJson<ApiChapter>(fallback);
  if (Array.isArray(d2.verses) && d2.verses.length) return d2.verses;
  throw new AppError(t('misc.invalidResponse'));
}

/**
 * Make sure the blocks of a chapter are stored. Resolves to the number of verses
 * stored (0 when the chapter was already there). Throws a readable AppError.
 */
export async function ensureChapter(pub: Publication, doc: DocumentRow, existing: Block[]): Promise<number> {
  if (existing.length > 0 || pub.source !== 'remote' || !isBibleApiPub(pub.id)) return 0;
  if (doc.book == null || doc.chapter == null) return 0;
  const book = bookByNumber(doc.book);
  if (!book) return 0;
  await assertNetwork('api');
  const translation = pub.id.slice(PREFIX.length);
  const verses = await queued(() => requestChapter(translation, book.usfm, book.en, doc.chapter as number));
  const rows = verses
    .filter((v) => typeof v.text === 'string' && v.text.trim())
    .map((v, i) => ({ idx: i, num: typeof v.verse === 'number' ? v.verse : i + 1, text: clean(v.text as string) }));
  if (!rows.length) throw new AppError(t('misc.invalidResponse'));
  await transaction(async (db) => {
    await db.runAsync('DELETE FROM Block WHERE docId = ?', [doc.id]);
    for (const r of rows) {
      await db.runAsync("INSERT INTO Block (docId, idx, type, num, text, footnotes) VALUES (?,?,'verse',?,?,NULL)", [
        doc.id,
        r.idx,
        r.num,
        r.text,
      ]);
    }
  });
  await run('UPDATE Publication SET size = size + ? WHERE id = ?', [rows.reduce((s, r) => s + r.text.length, 0), pub.id]);
  emitChange('documents');
  return rows.length;
}
