import * as Network from 'expo-network';
import { settingsStore } from '@/store/settings';
import { t } from '@/i18n';

/** An error whose message is already user-readable and translated. */
export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppError';
  }
}

export function errorMessage(e: unknown): string {
  if (e instanceof Error && e.message) return e.message;
  return t('common.error');
}

export async function getNet(): Promise<{ online: boolean; cellular: boolean }> {
  try {
    const s = await Network.getNetworkStateAsync();
    const online = s.isConnected !== false && s.isInternetReachable !== false;
    return { online, cellular: s.type === Network.NetworkStateType.CELLULAR };
  } catch {
    // If the state cannot be read we let the request itself succeed or fail.
    return { online: true, cellular: false };
  }
}

export type NetPurpose = 'download' | 'stream' | 'api';

/** Throws an AppError when the user's settings or the connection forbid this kind of traffic. */
export async function assertNetwork(purpose: NetPurpose): Promise<void> {
  const s = settingsStore.get();
  if (s.offlineMode) throw new AppError(t('common.offlineBlocked'));
  const n = await getNet();
  if (!n.online) throw new AppError(t('common.noConnection'));
  if (n.cellular) {
    if (purpose === 'download' && !s.downloadCellular) throw new AppError(t('common.cellularBlocked'));
    if (purpose === 'stream' && !s.streamCellular) throw new AppError(t('misc.streamCellularBlocked'));
  }
}

export function assertHttpsUrl(url: string): string {
  const u = url.trim();
  if (!/^https:\/\/[^\s/]+\.[^\s/]+/i.test(u) && !/^https:\/\/localhost/i.test(u)) throw new AppError(t('misc.httpsOnly'));
  return u;
}

/** Resolve a possibly-relative URL against the URL of the document that references it. */
export function resolveUrl(base: string, rel: string): string {
  if (/^https?:\/\//i.test(rel)) return rel;
  const m = /^(https?:\/\/[^/]+)(\/[^?#]*)?/i.exec(base);
  if (!m) return rel;
  const origin = m[1];
  if (rel.startsWith('/')) return origin + rel;
  const dir = (m[2] ?? '/').replace(/[^/]*$/, '');
  return origin + dir + rel;
}

export async function fetchJson<T>(url: string, timeoutMs = 20000): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new AppError(t('misc.httpError', { status: res.status }));
    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof AppError) throw e;
    if (ctl.signal.aborted) throw new AppError(t('misc.timeout'));
    if (e instanceof SyntaxError) throw new AppError(t('misc.invalidResponse'));
    throw new AppError(t('misc.requestFailed'));
  } finally {
    clearTimeout(timer);
  }
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
