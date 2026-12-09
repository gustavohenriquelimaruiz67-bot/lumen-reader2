// URL builders for expo-router paths, so every screen links the same way.

const enc = encodeURIComponent;

export function readerHref(pubId: string, docKey: string, opts: { block?: number | null; q?: string } = {}): string {
  const qs: string[] = [];
  if (opts.block != null) qs.push(`block=${opts.block}`);
  if (opts.q) qs.push(`q=${enc(opts.q)}`);
  return `/reader/${enc(pubId)}/${enc(docKey)}${qs.length ? '?' + qs.join('&') : ''}`;
}

export const pubHref = (pubId: string) => `/pub/${enc(pubId)}`;
export const noteHref = (id: number | 'new') => `/note/${id}`;
export const tagHref = (id: number) => `/tag/${id}`;
export const playlistHref = (id: number) => `/playlist/${id}`;

export function newNoteHref(p: { pubId?: string; docKey?: string; blockIdx?: number | null; ref?: string; quote?: string }): string {
  const qs: string[] = [];
  if (p.pubId) qs.push(`pubId=${enc(p.pubId)}`);
  if (p.docKey) qs.push(`docKey=${enc(p.docKey)}`);
  if (p.blockIdx != null) qs.push(`blockIdx=${p.blockIdx}`);
  if (p.ref) qs.push(`ref=${enc(p.ref)}`);
  if (p.quote) qs.push(`quote=${enc(p.quote.slice(0, 600))}`);
  return `/note/new${qs.length ? '?' + qs.join('&') : ''}`;
}

export function playerHref(p: { mediaId?: string; playlistId?: number; index?: number; week?: string }): string {
  const qs: string[] = [];
  if (p.mediaId) qs.push(`mediaId=${enc(p.mediaId)}`);
  if (p.playlistId != null) qs.push(`playlistId=${p.playlistId}`);
  if (p.index != null) qs.push(`index=${p.index}`);
  if (p.week) qs.push(`week=${enc(p.week)}`);
  return `/player${qs.length ? '?' + qs.join('&') : ''}`;
}

export function searchHref(p: { q?: string; pubId?: string } = {}): string {
  const qs: string[] = [];
  if (p.q) qs.push(`q=${enc(p.q)}`);
  if (p.pubId) qs.push(`pubId=${enc(p.pubId)}`);
  return `/search${qs.length ? '?' + qs.join('&') : ''}`;
}

/** First string of a possibly repeated route param. */
export function param(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}
