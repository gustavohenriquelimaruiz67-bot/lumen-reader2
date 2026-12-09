// Installing publications from packs, and syncing catalogs.
//
// Content is never hard-wired into the app: it arrives as "lumen-pack" files that
// the user imports, or from catalogs (JSON indexes hosted wherever the user wants).
import * as DocumentPicker from 'expo-document-picker';
import { getMeta, run, setMeta } from '@/db/client';
import { emitChange } from '@/db/events';
import { getPublication, installPack, validatePack } from '@/db/publications';
import { upsertDaily, upsertNews } from '@/db/misc';
import { settingsStore, updateSettings } from '@/store/settings';
import type { CatalogPublication, LumenCatalog, LumenPack, Publication } from '@/types';
import { mondayOf } from '@/utils/format';
import { AppError, assertHttpsUrl, assertNetwork, fetchJson, resolveUrl } from './network';
import { readTextFile } from './share';
import { t } from '@/i18n';

/* --------------------------------------------------------------- bundled */

// Metro resolves these JSON files at build time.
const BUNDLED: LumenPack[] = [
  require('../../assets/packs/guide-pt.json') as LumenPack,
  require('../../assets/packs/guide-en.json') as LumenPack,
  require('../../assets/packs/week-example-pt.json') as LumenPack,
];
const BUNDLED_VERSION = 1;

/** Install the packs that ship inside the app (user guide, example weekly pack). Idempotent. */
export async function ensureBundledPacks(): Promise<void> {
  const signature = `${BUNDLED_VERSION}|${mondayOf()}`;
  if ((await getMeta('bundled.signature')) === signature) return;
  for (const pack of BUNDLED) {
    try {
      await installPack(validatePack(pack), { source: 'bundled' });
    } catch {
      // A broken bundled pack must never prevent the app from starting.
    }
  }
  await setMeta('bundled.signature', signature);
}

/* ---------------------------------------------------------------- import */

export async function installPackFromText(text: string, meta: { source: Publication['source']; sourceUrl?: string }): Promise<Publication> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new AppError(t('misc.notJson'));
  }
  let pack: LumenPack;
  try {
    pack = validatePack(json);
  } catch (e) {
    throw new AppError(t('misc.invalidPack', { reason: e instanceof Error ? e.message.replace(/^Invalid pack: /, '') : '' }));
  }
  return installPack(pack, { ...meta, bytes: text.length });
}

/** Let the user pick a pack file (.json) and install it. Returns null if cancelled. */
export async function importPackFromPicker(): Promise<Publication | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets?.length) return null;
  const text = await readTextFile(res.assets[0].uri);
  return installPackFromText(text, { source: 'imported' });
}

export async function installPackFromUrl(url: string): Promise<Publication> {
  const safe = assertHttpsUrl(url);
  await assertNetwork('download');
  const json = await fetchJson<unknown>(safe, 60000);
  let pack: LumenPack;
  try {
    pack = validatePack(json);
  } catch (e) {
    throw new AppError(t('misc.invalidPack', { reason: e instanceof Error ? e.message.replace(/^Invalid pack: /, '') : '' }));
  }
  return installPack(pack, { source: 'remote', sourceUrl: safe, bytes: JSON.stringify(json).length });
}

/* --------------------------------------------------------------- catalogs */

export interface CatalogEntry extends CatalogPublication {
  /** Absolute pack URL. */
  packUrlAbs: string;
}

export interface CatalogCache {
  url: string;
  title: string;
  updatedAt: string | null;
  fetchedAt: number;
  publications: CatalogEntry[];
}

const CACHE_KEY = 'catalog.cache.v1';

export async function readCatalogCache(): Promise<CatalogCache[]> {
  try {
    const raw = await getMeta(CACHE_KEY);
    return raw ? (JSON.parse(raw) as CatalogCache[]) : [];
  } catch {
    return [];
  }
}

function validateCatalog(x: unknown): LumenCatalog {
  const c = x as LumenCatalog | null;
  if (!c || typeof c !== 'object' || c.format !== 'lumen-catalog' || c.version !== 1 || !Array.isArray(c.publications)) {
    throw new AppError(t('misc.invalidCatalog'));
  }
  return c;
}

async function upsertCatalogMedia(catalogUrl: string, c: LumenCatalog): Promise<void> {
  const now = Date.now();
  for (const m of c.media ?? []) {
    if (!m || typeof m.id !== 'string' || typeof m.url !== 'string' || !['audio', 'video', 'image'].includes(m.kind)) continue;
    await run(
      `INSERT INTO Media (id,pubId,kind,title,url,thumb,durationMs,size,lang,grp,weekStart,localUri,addedAt)
       VALUES (?,NULL,?,?,?,?,?,?,?,?,?,NULL,?)
       ON CONFLICT(id) DO UPDATE SET kind=excluded.kind, title=excluded.title, url=excluded.url, thumb=excluded.thumb,
         durationMs=excluded.durationMs, size=excluded.size, lang=excluded.lang, grp=excluded.grp, weekStart=excluded.weekStart`,
      [
        'c-' + m.id,
        m.kind,
        m.title,
        resolveUrl(catalogUrl, m.url),
        m.thumb ? resolveUrl(catalogUrl, m.thumb) : null,
        m.durationMs ?? 0,
        m.size ?? 0,
        m.lang ?? 'pt',
        m.group ?? null,
        m.weekStart === 'auto' ? mondayOf() : m.weekStart ?? null,
        now,
      ],
    );
  }
  emitChange('media');
}

export async function syncCatalog(url: string): Promise<CatalogCache> {
  const safe = assertHttpsUrl(url);
  await assertNetwork('api');
  const c = validateCatalog(await fetchJson<unknown>(safe));
  await upsertNews(
    (c.news ?? []).filter((n) => n && typeof n.id === 'string' && typeof n.title === 'string').map((n) => ({ ...n, id: 'c-' + n.id })),
  );
  await upsertDaily((c.daily ?? []).filter((d) => d && typeof d.date === 'string' && typeof d.text === 'string'));
  await upsertCatalogMedia(safe, c);
  const entry: CatalogCache = {
    url: safe,
    title: c.title ?? safe,
    updatedAt: c.updatedAt ?? null,
    fetchedAt: Date.now(),
    publications: c.publications
      .filter((p) => p && typeof p.id === 'string' && typeof p.title === 'string' && typeof p.packUrl === 'string')
      .map((p) => ({ ...p, packUrlAbs: resolveUrl(safe, p.packUrl) })),
  };
  const all = (await readCatalogCache()).filter((x) => x.url !== safe);
  all.push(entry);
  await setMeta(CACHE_KEY, JSON.stringify(all));
  return entry;
}

/** Sync every configured catalog. Individual failures are collected, not thrown. */
export async function syncAllCatalogs(): Promise<{ ok: number; failed: { url: string; message: string }[] }> {
  const urls = settingsStore.get().catalogs;
  const failed: { url: string; message: string }[] = [];
  let ok = 0;
  for (const url of urls) {
    try {
      await syncCatalog(url);
      ok += 1;
    } catch (e) {
      failed.push({ url, message: e instanceof Error ? e.message : String(e) });
    }
  }
  if (urls.length) updateSettings({ lastCatalogSync: Date.now() });
  return { ok, failed };
}

export async function addCatalogUrl(url: string): Promise<CatalogCache> {
  const safe = assertHttpsUrl(url);
  const entry = await syncCatalog(safe);
  const cur = settingsStore.get().catalogs;
  if (!cur.includes(safe)) updateSettings({ catalogs: [...cur, safe] });
  return entry;
}

export async function removeCatalogUrl(url: string): Promise<void> {
  updateSettings({ catalogs: settingsStore.get().catalogs.filter((u) => u !== url) });
  const rest = (await readCatalogCache()).filter((x) => x.url !== url);
  await setMeta(CACHE_KEY, JSON.stringify(rest));
}

export async function installFromCatalog(entry: CatalogEntry): Promise<Publication> {
  return installPackFromUrl(entry.packUrlAbs);
}

export async function installedVersion(id: string): Promise<number | null> {
  const p = await getPublication(id);
  return p ? p.version : null;
}
