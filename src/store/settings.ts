import { createStore } from './createStore';
import { getMeta, setMeta } from '@/db/client';
import { emitChange } from '@/db/events';
import type { AppLang, EndAction, OnlineLink, ThemeMode } from '@/types';
import type { BlurStrength } from '@/theme/tokens';

export interface Settings {
  theme: ThemeMode;
  lang: AppLang | 'system';
  /** Publication languages shown in the library. Empty = all. */
  contentLangs: string[];
  fontScale: number;
  readingFont: 'sans' | 'serif';
  lineSpacing: number;
  streamCellular: boolean;
  downloadCellular: boolean;
  offlineMode: boolean;
  playlistStartAction: 'play' | 'pause';
  defaultEndAction: EndAction;
  reduceTransparency: boolean;
  blurStrength: BlurStrength;
  haptics: boolean;
  catalogs: string[];
  links: OnlineLink[];
  termsAcceptedAt: number | null;
  whatsNewSeen: string;
  libraryView: 'grid' | 'list';
  librarySort: 'title' | 'year' | 'symbol' | 'size' | 'frequent' | 'rare';
  bibleView: 'grid' | 'list';
  lastBible: { pubId: string; docKey: string } | null;
  lastCatalogSync: number | null;
}

export const defaultSettings: Settings = {
  theme: 'system',
  lang: 'system',
  contentLangs: [],
  fontScale: 1,
  readingFont: 'serif',
  lineSpacing: 1,
  streamCellular: true,
  downloadCellular: false,
  offlineMode: false,
  playlistStartAction: 'play',
  defaultEndAction: 'continue',
  reduceTransparency: false,
  blurStrength: 'normal',
  haptics: true,
  catalogs: [],
  links: [],
  termsAcceptedAt: null,
  whatsNewSeen: '',
  libraryView: 'grid',
  librarySort: 'title',
  bibleView: 'grid',
  lastBible: null,
  lastCatalogSync: null,
};

export const settingsStore = createStore<Settings>(defaultSettings);
const META_KEY = 'settings.v1';

export async function loadSettings(): Promise<void> {
  try {
    const raw = await getMeta(META_KEY);
    if (raw) settingsStore.replace({ ...defaultSettings, ...(JSON.parse(raw) as Partial<Settings>) });
  } catch {
    settingsStore.replace(defaultSettings);
  }
}

export function updateSettings(patch: Partial<Settings>): void {
  settingsStore.set(patch);
  void setMeta(META_KEY, JSON.stringify(settingsStore.get())).then(() => emitChange('settings'));
}

export function useSettings(): Settings {
  return settingsStore.use((s) => s);
}

export function useSetting<K extends keyof Settings>(key: K): Settings[K] {
  return settingsStore.use((s) => s[key]);
}

export function resetSettings(): void {
  settingsStore.replace(defaultSettings);
  void setMeta(META_KEY, JSON.stringify(defaultSettings));
}
