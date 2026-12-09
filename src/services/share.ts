import { Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { AppError } from './network';
import { t } from '@/i18n';

export async function shareText(message: string, title?: string): Promise<void> {
  await Share.share({ message, title });
}

export async function copyText(text: string): Promise<void> {
  await Clipboard.setStringAsync(text);
}

/** Write `content` to a temporary file and open the system share sheet for it. */
export async function shareFileContent(filename: string, content: string, mime = 'application/json'): Promise<void> {
  const f = new File(Paths.cache, filename);
  if (f.exists) f.delete();
  f.create();
  await f.write(content);
  if (!(await Sharing.isAvailableAsync())) throw new AppError(t('misc.sharingUnavailable'));
  await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: filename });
}

export async function readTextFile(uri: string): Promise<string> {
  try {
    return await new File(uri).text();
  } catch {
    // content:// URIs delivered by other apps are not always readable through File.
    const res = await fetch(uri);
    return res.text();
  }
}
