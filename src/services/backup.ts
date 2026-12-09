// Backup & restore of the user's own data (notes, tags, highlights, bookmarks,
// playlists, history and preferences) as a single JSON file.
import * as DocumentPicker from 'expo-document-picker';
import { all, getDb, transaction } from '@/db/client';
import { emitChange } from '@/db/events';
import { settingsStore, updateSettings } from '@/store/settings';
import type { Settings } from '@/store/settings';
import { AppError } from './network';
import { readTextFile, shareFileContent } from './share';
import { isoDate } from '@/utils/format';
import { t } from '@/i18n';

const TABLES: Record<string, string[]> = {
  Note: ['id', 'guid', 'pubId', 'docKey', 'blockIdx', 'title', 'content', 'color', 'createdAt', 'updatedAt'],
  Tag: ['id', 'name', 'createdAt'],
  TagMap: ['id', 'tagId', 'noteId'],
  UserMark: ['id', 'pubId', 'docKey', 'blockIdx', 'color', 'createdAt'],
  Bookmark: ['id', 'pubId', 'docKey', 'blockIdx', 'slot', 'title', 'snippet', 'createdAt'],
  Playlist: ['id', 'name', 'createdAt', 'updatedAt'],
  PlaylistItem: ['id', 'playlistId', 'ord', 'kind', 'title', 'uri', 'thumb', 'durationMs', 'startMs', 'endMs', 'endAction', 'mediaId'],
  History: ['id', 'pubId', 'docKey', 'blockIdx', 'title', 'openedAt'],
};
/** Order matters for foreign keys when restoring. */
const RESTORE_ORDER = ['Note', 'Tag', 'TagMap', 'Playlist', 'PlaylistItem', 'UserMark', 'Bookmark', 'History'];

const SETTINGS_KEYS: (keyof Settings)[] = [
  'theme',
  'lang',
  'contentLangs',
  'fontScale',
  'readingFont',
  'lineSpacing',
  'playlistStartAction',
  'defaultEndAction',
  'catalogs',
  'links',
  'blurStrength',
  'reduceTransparency',
  'haptics',
];

export interface BackupFile {
  format: 'lumen-backup';
  version: 1;
  createdAt: string;
  data: Record<string, Record<string, unknown>[]>;
  settings: Partial<Settings>;
}

export async function buildBackup(): Promise<BackupFile> {
  const data: BackupFile['data'] = {};
  for (const [table, cols] of Object.entries(TABLES)) {
    data[table] = await all<Record<string, unknown>>(`SELECT ${cols.join(', ')} FROM ${table}`);
  }
  const s = settingsStore.get();
  const settings: Record<string, unknown> = {};
  for (const k of SETTINGS_KEYS) settings[k] = s[k];
  return { format: 'lumen-backup', version: 1, createdAt: new Date().toISOString(), data, settings: settings as Partial<Settings> };
}

export function backupCounts(b: BackupFile): { notes: number; tags: number; marks: number; bookmarks: number; playlists: number } {
  return {
    notes: b.data.Note?.length ?? 0,
    tags: b.data.Tag?.length ?? 0,
    marks: b.data.UserMark?.length ?? 0,
    bookmarks: b.data.Bookmark?.length ?? 0,
    playlists: b.data.Playlist?.length ?? 0,
  };
}

export async function exportBackup(): Promise<void> {
  const b = await buildBackup();
  await shareFileContent(`lumen-backup-${isoDate(new Date())}.json`, JSON.stringify(b));
}

export function isBackupFile(x: unknown): x is BackupFile {
  const b = x as BackupFile | null;
  return !!b && typeof b === 'object' && b.format === 'lumen-backup' && b.version === 1 && !!b.data && typeof b.data === 'object';
}

/** Replace all user data with the contents of a backup. */
export async function restoreBackup(b: BackupFile): Promise<void> {
  const db = await getDb();
  await transaction(async () => {
    for (const table of [...RESTORE_ORDER].reverse()) await db.runAsync(`DELETE FROM ${table}`);
    for (const table of RESTORE_ORDER) {
      const cols = TABLES[table];
      const rows = b.data[table];
      if (!Array.isArray(rows)) continue;
      const stmt = await db.prepareAsync(
        `INSERT OR REPLACE INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`,
      );
      try {
        for (const row of rows) {
          await stmt.executeAsync(
            cols.map((c) => {
              const v = row[c];
              return v === undefined || v === null ? null : typeof v === 'number' || typeof v === 'string' ? v : String(v);
            }),
          );
        }
      } finally {
        await stmt.finalizeAsync();
      }
    }
  });
  if (b.settings) {
    const patch: Record<string, unknown> = {};
    for (const k of SETTINGS_KEYS) if (b.settings[k] !== undefined) patch[k] = b.settings[k];
    updateSettings(patch as Partial<Settings>);
  }
  emitChange('notes', 'tags', 'marks', 'bookmarks', 'playlists', 'history', 'settings');
}

/** Pick a backup file and return it (validated). Null when cancelled. */
export async function pickBackup(): Promise<BackupFile | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  let json: unknown;
  try {
    json = JSON.parse(await readTextFile(res.assets[0].uri));
  } catch {
    throw new AppError(t('misc.notJson'));
  }
  if (!isBackupFile(json)) throw new AppError(t('settings.backupInvalid'));
  return json;
}
