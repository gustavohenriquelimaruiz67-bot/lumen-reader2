// Handles files that reach the app from outside (share sheet / "open with").
import { Directory, File, Paths } from 'expo-file-system';
import { addMedia, importPlaylist, isPlaylistFile } from '@/db/playlists';
import { validatePack } from '@/db/publications';
import type { MediaRow, Publication } from '@/types';
import type { BackupFile } from './backup';
import { isBackupFile } from './backup';
import { guessKind } from './media';
import { AppError } from './network';
import { installPackFromText } from './packs';
import { readTextFile } from './share';
import { fileExt } from '@/utils/format';
import { t } from '@/i18n';

export type ImportResult =
  | { kind: 'pack'; publication: Publication }
  | { kind: 'playlist'; id: number }
  | { kind: 'backup'; file: BackupFile }
  | { kind: 'media'; row: MediaRow };

function ensureMediaDir(): Directory {
  const d = new Directory(Paths.document, 'media');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

/** Copy a picked / shared file into app storage. Some content:// providers cannot be read directly. */
async function copyInto(uri: string, target: File): Promise<void> {
  try {
    await new File(uri).copy(target);
  } catch {
    throw new AppError(t('misc.cannotRead'));
  }
}

/**
 * Import whatever `uri` points to. Media files are copied into app storage;
 * JSON is detected by its `format` field (pack, playlist, backup).
 * `askKind` is used when a media file's type cannot be determined.
 */
export async function importFromUri(
  uri: string,
  askKind?: () => Promise<'audio' | 'video' | null>,
): Promise<ImportResult> {
  const ext = fileExt(uri);
  const mediaKind = guessKind(uri);
  if (mediaKind) {
    const dir = ensureMediaDir();
    const name = decodeURIComponent(uri.split('?')[0].split('/').pop() ?? `media-${Date.now()}.${ext || 'bin'}`);
    const target = new File(dir, `${Date.now()}-${name.replace(/[^\w.\- ]+/g, '_')}`);
    await copyInto(uri, target);
    const row = await addMedia({
      kind: mediaKind,
      title: name.replace(/\.[A-Za-z0-9]{1,5}$/, ''),
      url: target.uri,
      localUri: target.uri,
      size: target.size ?? 0,
    });
    return { kind: 'media', row };
  }

  let text: string;
  try {
    text = await readTextFile(uri);
  } catch {
    throw new AppError(t('misc.cannotRead'));
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    // Not JSON: it may be a media file without a recognizable extension (content:// URIs).
    const k = askKind ? await askKind() : null;
    if (!k) throw new AppError(t('misc.unsupportedFile'));
    const dir = ensureMediaDir();
    const target = new File(dir, `${Date.now()}.${k === 'video' ? 'mp4' : 'mp3'}`);
    await copyInto(uri, target);
    const row = await addMedia({ kind: k, title: t('media.importedFile'), url: target.uri, localUri: target.uri, size: target.size ?? 0 });
    return { kind: 'media', row };
  }

  if (isPlaylistFile(json)) return { kind: 'playlist', id: await importPlaylist(json) };
  if (isBackupFile(json)) return { kind: 'backup', file: json };
  validatePack(json); // throws a readable error if it is not a pack either
  return { kind: 'pack', publication: await installPackFromText(text, { source: 'imported' }) };
}
