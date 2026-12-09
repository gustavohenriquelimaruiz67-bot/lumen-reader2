// Importing, downloading and deleting media files.
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { addMedia, deleteMedia, setMediaLocal } from '@/db/playlists';
import type { MediaKind, MediaRow } from '@/types';
import { fileExt } from '@/utils/format';
import { AppError, assertHttpsUrl, assertNetwork } from './network';
import { t } from '@/i18n';

const AUDIO_EXT = ['mp3', 'm4a', 'aac', 'wav', 'ogg', 'oga', 'opus', 'flac', 'mka'];
const VIDEO_EXT = ['mp4', 'm4v', 'mkv', 'webm', 'mov', '3gp', 'avi'];
const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'heic'];

export function guessKind(nameOrUrl: string, mime?: string | null): MediaKind | null {
  if (mime) {
    if (mime.startsWith('audio/')) return 'audio';
    if (mime.startsWith('video/')) return 'video';
    if (mime.startsWith('image/')) return 'image';
  }
  const e = fileExt(nameOrUrl);
  if (AUDIO_EXT.includes(e)) return 'audio';
  if (VIDEO_EXT.includes(e)) return 'video';
  if (IMAGE_EXT.includes(e)) return 'image';
  return null;
}

function stripExt(name: string): string {
  return name.replace(/\.[A-Za-z0-9]{1,5}$/, '');
}

function mediaDir(): Directory {
  const d = new Directory(Paths.document, 'media');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

function uniqueName(dir: Directory, name: string): string {
  const safe = name.replace(/[^\w.\- ]+/g, '_');
  const ext = fileExt(safe);
  const base = ext ? safe.slice(0, -(ext.length + 1)) : safe;
  let candidate = safe;
  let n = 1;
  while (new File(dir, candidate).exists) {
    candidate = `${base}-${n++}${ext ? '.' + ext : ''}`;
  }
  return candidate;
}

async function copyIntoLibrary(srcUri: string, name: string): Promise<{ uri: string; size: number }> {
  const dir = mediaDir();
  const target = new File(dir, uniqueName(dir, name));
  await new File(srcUri).copy(target);
  return { uri: target.uri, size: target.size ?? 0 };
}

/** Pick audio / video / image files and add them to the media library (copied into app storage). */
export async function importMediaFromPicker(): Promise<MediaRow[]> {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['audio/*', 'video/*', 'image/*'],
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (res.canceled || !res.assets?.length) return [];
  const out: MediaRow[] = [];
  for (const a of res.assets) {
    const kind = guessKind(a.name, a.mimeType);
    if (!kind) continue;
    const { uri, size } = await copyIntoLibrary(a.uri, a.name);
    out.push(await addMedia({ kind, title: stripExt(a.name), url: uri, localUri: uri, size }));
  }
  if (!out.length) throw new AppError(t('media.noSupportedFiles'));
  return out;
}

/** Pick photos/videos from the gallery (asks for gallery permission only when used). */
export async function importMediaFromGallery(): Promise<MediaRow[]> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new AppError(t('media.galleryPermission'));
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images', 'videos'],
    allowsMultipleSelection: true,
    quality: 1,
  });
  if (res.canceled || !res.assets?.length) return [];
  const out: MediaRow[] = [];
  for (const a of res.assets) {
    const name = a.fileName ?? `media-${Date.now()}.${a.type === 'video' ? 'mp4' : 'jpg'}`;
    const kind: MediaKind = a.type === 'video' ? 'video' : 'image';
    const { uri, size } = await copyIntoLibrary(a.uri, name);
    out.push(
      await addMedia({ kind, title: stripExt(name), url: uri, localUri: uri, size, durationMs: Math.round(a.duration ?? 0) }),
    );
  }
  return out;
}

/** Add a streamable link (https) to the library. */
export async function addMediaFromUrl(url: string, title: string, kind?: MediaKind): Promise<MediaRow> {
  const safe = assertHttpsUrl(url);
  const k = kind ?? guessKind(safe);
  if (!k) throw new AppError(t('media.unknownKind'));
  const name = title.trim() || stripExt(decodeURIComponent(safe.split('?')[0].split('/').pop() ?? 'media'));
  return addMedia({ kind: k, title: name, url: safe });
}

export async function downloadMedia(m: MediaRow): Promise<void> {
  if (m.localUri) return;
  if (!/^https?:\/\//i.test(m.url)) throw new AppError(t('media.notDownloadable'));
  const url = assertHttpsUrl(m.url);
  await assertNetwork('download');
  const dir = mediaDir();
  const ext = fileExt(url) || (m.kind === 'video' ? 'mp4' : m.kind === 'audio' ? 'mp3' : 'jpg');
  const file = await File.downloadFileAsync(url, new File(dir, uniqueName(dir, `${m.id.replace(/[^\w-]/g, '')}.${ext}`)));
  await setMediaLocal(m.id, file.uri, file.size ?? m.size);
}

export async function removeDownload(m: MediaRow): Promise<void> {
  if (!m.localUri) return;
  try {
    const f = new File(m.localUri);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
  const isUserFile = m.id.startsWith('u-') && m.url === m.localUri;
  if (isUserFile) await deleteMedia(m.id);
  else await setMediaLocal(m.id, null);
}

export async function deleteMediaEntry(m: MediaRow): Promise<void> {
  if (m.localUri) {
    try {
      const f = new File(m.localUri);
      if (f.exists) f.delete();
    } catch {
      // ignore
    }
  }
  await deleteMedia(m.id);
}

export function mediaDirSize(): number {
  try {
    const d = new Directory(Paths.document, 'media');
    return d.exists ? d.size ?? 0 : 0;
  } catch {
    return 0;
  }
}

export function clearCache(): void {
  try {
    const d = new Directory(Paths.cache);
    for (const entry of d.list()) {
      try {
        entry.delete();
      } catch {
        // skip locked entries
      }
    }
  } catch {
    // nothing to clear
  }
}

export function cacheSize(): number {
  try {
    return new Directory(Paths.cache).size ?? 0;
  } catch {
    return 0;
  }
}
