// Domain types shared by the whole app.

export type PubKind =
  | 'bible'
  | 'book'
  | 'brochure'
  | 'tract'
  | 'magazine'
  | 'manual'
  | 'workbook'
  | 'weekly'
  | 'other';

export const PUB_KINDS: PubKind[] = [
  'bible',
  'book',
  'brochure',
  'tract',
  'magazine',
  'manual',
  'workbook',
  'weekly',
  'other',
];

export type DocKind = 'chapter' | 'article' | 'section';
export type BlockType = 'heading' | 'para' | 'verse' | 'quote' | 'list';
export type MediaKind = 'audio' | 'video' | 'image';
export type EndAction = 'continue' | 'stop' | 'freeze';
export type ThemeMode = 'system' | 'light' | 'dark';
export type AppLang = 'pt' | 'en';

export interface Publication {
  id: string;
  title: string;
  shortTitle: string;
  kind: PubKind;
  year: number | null;
  lang: string;
  description: string;
  color: string;
  source: 'bundled' | 'imported' | 'remote';
  sourceUrl: string | null;
  version: number;
  size: number;
  installedAt: number;
  favorite: boolean;
  openCount: number;
  weekStart: string | null;
}

export interface DocumentRow {
  id: number;
  pubId: string;
  key: string;
  ord: number;
  title: string;
  kind: DocKind;
  book: number | null;
  chapter: number | null;
  grp: string | null;
}

export interface Block {
  id: number;
  docId: number;
  idx: number;
  type: BlockType;
  num: number | null;
  text: string;
  footnotes: string[];
}

/** A stable pointer into a document. Survives re-installing a publication. */
export interface Location {
  pubId: string;
  docKey: string;
  blockIdx: number | null;
}

export interface Mark extends Location {
  id: number;
  blockIdx: number;
  color: number;
  createdAt: number;
}

export interface BookmarkRow extends Location {
  id: number;
  slot: number;
  title: string;
  snippet: string;
  createdAt: number;
}

export interface Note extends Location {
  id: number;
  guid: string;
  title: string;
  content: string;
  color: number;
  createdAt: number;
  updatedAt: number;
  tags?: Tag[];
}

export interface Tag {
  id: number;
  name: string;
  createdAt: number;
  noteCount?: number;
}

export interface Playlist {
  id: number;
  name: string;
  createdAt: number;
  updatedAt: number;
  itemCount?: number;
  durationMs?: number;
  thumb?: string | null;
}

export interface PlaylistItem {
  id: number;
  playlistId: number;
  ord: number;
  kind: MediaKind;
  title: string;
  uri: string;
  thumb: string | null;
  durationMs: number;
  startMs: number;
  endMs: number;
  endAction: EndAction | null;
  mediaId: string | null;
}

export interface MediaRow {
  id: string;
  pubId: string | null;
  kind: MediaKind;
  title: string;
  url: string;
  thumb: string | null;
  durationMs: number;
  size: number;
  lang: string;
  grp: string | null;
  weekStart: string | null;
  localUri: string | null;
  addedAt: number;
}

export interface HistoryRow extends Location {
  id: number;
  title: string;
  openedAt: number;
}

export interface NewsRow {
  id: string;
  title: string;
  body: string;
  url: string | null;
  date: string;
  read: boolean;
}

export interface OnlineLink {
  id: string;
  title: string;
  url: string;
}

// ---------------------------------------------------------------------------
// Pack and catalog formats (see docs/PACK_FORMAT.md)
// ---------------------------------------------------------------------------

export interface PackBlock {
  type: BlockType;
  num?: number | null;
  text: string;
  footnotes?: string[];
}

export interface PackDocument {
  key?: string;
  title: string;
  kind?: DocKind;
  book?: number | null;
  chapter?: number | null;
  group?: string | null;
  blocks: PackBlock[];
}

export interface PackMedia {
  id: string;
  kind: MediaKind;
  title: string;
  url: string;
  thumb?: string | null;
  durationMs?: number;
  size?: number;
  lang?: string;
  group?: string | null;
  weekStart?: string | null;
}

export interface PackPublication {
  id: string;
  title: string;
  shortTitle?: string;
  kind: PubKind;
  year?: number | null;
  lang: string;
  description?: string;
  color?: string;
  version?: number;
  /** ISO date (Monday) or "auto" (current week) for weekly packs. */
  weekStart?: string | null;
}

export interface LumenPack {
  format: 'lumen-pack';
  version: 1;
  publication: PackPublication;
  documents: PackDocument[];
  media?: PackMedia[];
}

export interface CatalogPublication extends PackPublication {
  size?: number;
  packUrl: string;
  updatedAt?: string;
}

export interface CatalogNews {
  id: string;
  title: string;
  body: string;
  url?: string | null;
  date: string;
}

export interface CatalogDaily {
  /** "MM-DD" or "YYYY-MM-DD". */
  date: string;
  ref: string;
  text: string;
}

export interface LumenCatalog {
  format: 'lumen-catalog';
  version: 1;
  title?: string;
  updatedAt?: string;
  publications: CatalogPublication[];
  media?: PackMedia[];
  news?: CatalogNews[];
  daily?: CatalogDaily[];
  links?: { title: string; url: string }[];
}
