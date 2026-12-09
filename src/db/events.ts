import { useCallback, useEffect, useRef, useState } from 'react';

export type Topic =
  | 'publications'
  | 'documents'
  | 'marks'
  | 'bookmarks'
  | 'notes'
  | 'tags'
  | 'playlists'
  | 'media'
  | 'history'
  | 'search'
  | 'news'
  | 'daily'
  | 'settings';

type Listener = (topics: Topic[]) => void;
const listeners = new Set<Listener>();

/** Notify live queries that some tables changed. */
export function emitChange(...topics: Topic[]): void {
  listeners.forEach((l) => l(topics));
}

export interface Live<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | null;
  refresh: () => void;
}

/**
 * Run an async query and re-run it whenever one of `topics` changes or `deps`
 * change. Stale responses are discarded.
 */
export function useLive<T>(topics: Topic[], fetcher: () => Promise<T>, deps: unknown[] = []): Live<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const seq = useRef(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const topicKey = topics.join('|');

  const load = useCallback(() => {
    const my = ++seq.current;
    setLoading(true);
    fetcherRef
      .current()
      .then((d) => {
        if (my !== seq.current) return;
        setData(d);
        setError(null);
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (my !== seq.current) return;
        setError(e instanceof Error ? e : new Error(String(e)));
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, ...deps]);

  useEffect(() => {
    const mine = topicKey.split('|');
    const l: Listener = (changed) => {
      if (changed.some((c) => mine.includes(c))) load();
    };
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, [topicKey, load]);

  useEffect(
    () => () => {
      seq.current += 1;
    },
    [],
  );

  return { data, loading, error, refresh: load };
}
