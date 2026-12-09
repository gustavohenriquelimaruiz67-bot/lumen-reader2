import { useMemo } from 'react';
import { getLocales } from 'expo-localization';
import { settingsStore } from '@/store/settings';
import type { AppLang } from '@/types';
import * as common from './areas/common';
import * as home from './areas/home';
import * as library from './areas/library';
import * as bible from './areas/bible';
import * as reader from './areas/reader';
import * as personal from './areas/personal';
import * as media from './areas/media';
import * as meetings from './areas/meetings';
import * as search from './areas/search';
import * as settings from './areas/settings';
import * as misc from './areas/misc';
import * as catalog from './areas/catalog';

const pt = {
  ...common.pt,
  ...home.pt,
  ...library.pt,
  ...bible.pt,
  ...reader.pt,
  ...personal.pt,
  ...media.pt,
  ...meetings.pt,
  ...search.pt,
  ...settings.pt,
  ...misc.pt,
  ...catalog.pt,
};

export type Key = keyof typeof pt;

const en: Record<Key, string> = {
  ...common.en,
  ...home.en,
  ...library.en,
  ...bible.en,
  ...reader.en,
  ...personal.en,
  ...media.en,
  ...meetings.en,
  ...search.en,
  ...settings.en,
  ...misc.en,
  ...catalog.en,
};

const dictionaries: Record<AppLang, Record<Key, string>> = { pt, en };

export function systemLang(): AppLang {
  try {
    const code = getLocales()[0]?.languageCode ?? 'pt';
    return code === 'pt' ? 'pt' : 'en';
  } catch {
    return 'pt';
  }
}

export function resolveLang(pref: AppLang | 'system'): AppLang {
  return pref === 'system' ? systemLang() : pref;
}

export function getLang(): AppLang {
  return resolveLang(settingsStore.get().lang);
}

export type Vars = Record<string, string | number>;

export function translate(lang: AppLang, key: Key, vars?: Vars): string {
  const dict = dictionaries[lang];
  // "<key>.one" is the singular form, used automatically when count is 1.
  const one = vars && vars.count === 1 ? (`${key}.one` as Key) : null;
  let s: string = (one && (dict[one] ?? dictionaries.pt[one])) || dict[key] || dictionaries.pt[key] || key;
  if (vars) {
    for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
  }
  return s;
}

/** Non-reactive translation (use inside event handlers and services). */
export function t(key: Key, vars?: Vars): string {
  return translate(getLang(), key, vars);
}

export type TFn = (key: Key, vars?: Vars) => string;

/** Reactive translation hook: re-renders when the app language changes. */
export function useT(): TFn {
  const pref = settingsStore.use((s) => s.lang);
  const lang = resolveLang(pref);
  return useMemo<TFn>(() => (key, vars) => translate(lang, key, vars), [lang]);
}

export function useLang(): AppLang {
  const pref = settingsStore.use((s) => s.lang);
  return resolveLang(pref);
}
