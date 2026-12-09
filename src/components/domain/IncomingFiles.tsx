import { useEffect, useRef } from 'react';
import * as Linking from 'expo-linking';
import { useImportFlow } from '@/components/domain/useImportFlow';

/**
 * Handles files opened with / shared to the app (content:// and file:// URLs):
 * packs, playlists, backups and media files.
 */
export function IncomingFiles() {
  const { importUri } = useImportFlow();
  const seen = useRef<string | null>(null);

  useEffect(() => {
    const handle = (url: string | null) => {
      if (!url || !/^(content|file):\/\//i.test(url) || seen.current === url) return;
      seen.current = url;
      void importUri(url);
    };
    void Linking.getInitialURL().then(handle);
    const sub = Linking.addEventListener('url', (ev) => handle(ev.url));
    return () => sub.remove();
  }, [importUri]);

  return null;
}
