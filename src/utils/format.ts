import type { AppLang } from '@/types';
import { translate } from '@/i18n';
import { getLang } from '@/i18n';

export function uid(): string {
  const h = '0123456789abcdef';
  let s = '';
  for (let i = 0; i < 32; i++) {
    s += h[Math.floor(Math.random() * 16)];
    if (i === 7 || i === 11 || i === 15 || i === 19) s += '-';
  }
  return s;
}

export function formatBytes(n: number, lang: AppLang = getLang()): string {
  if (!n || n < 0) return '0 KB';
  const kb = n / 1024;
  const fmt = (v: number, d: number) => v.toFixed(d).replace('.', lang === 'pt' ? ',' : '.');
  if (kb < 1024) return `${fmt(kb, kb < 10 ? 1 : 0)} ${translate(lang, 'unit.kb')}`;
  const mb = kb / 1024;
  if (mb < 1024) return `${fmt(mb, mb < 10 ? 1 : 0)} ${translate(lang, 'unit.mb')}`;
  return `${fmt(mb / 1024, 1)} ${translate(lang, 'unit.gb')}`;
}

/** 83000 -> "1:23" ; 3_725_000 -> "1:02:05" */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function formatDate(ts: number | string | Date, lang: AppLang = getLang(), opts?: Intl.DateTimeFormatOptions): string {
  const d = ts instanceof Date ? ts : new Date(ts);
  try {
    return d.toLocaleDateString(lang === 'pt' ? 'pt-BR' : 'en-US', opts ?? { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function formatWeekday(d: Date, lang: AppLang = getLang()): string {
  try {
    return d.toLocaleDateString(lang === 'pt' ? 'pt-BR' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long' });
  } catch {
    return d.toDateString();
  }
}

export function relativeTime(ts: number, lang: AppLang = getLang()): string {
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  if (min < 1) return translate(lang, 'common.justNow');
  if (min < 60) return translate(lang, 'common.minutesAgo', { count: min });
  const h = Math.floor(min / 60);
  if (h < 24) return translate(lang, 'common.hoursAgo', { count: h });
  const d = Math.floor(h / 24);
  if (d === 1) return translate(lang, 'common.yesterday');
  return translate(lang, 'common.daysAgo', { count: d });
}

export function isoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Monday (local time) of the week containing `d`, as YYYY-MM-DD. */
export function mondayOf(d: Date = new Date()): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = (x.getDay() + 6) % 7; // Monday = 0
  x.setDate(x.getDate() - day);
  return isoDate(x);
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const x = new Date(y, m - 1, d + days);
  return isoDate(x);
}

export function parseIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function snippet(text: string, max = 140): string {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}

export function plural(count: number, one: string, other: string): string {
  return (count === 1 ? one : other).replace('{count}', String(count));
}

export function fileExt(nameOrUri: string): string {
  const clean = nameOrUri.split('?')[0].split('#')[0];
  const i = clean.lastIndexOf('.');
  return i < 0 ? '' : clean.slice(i + 1).toLowerCase();
}

export function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

/**
 * Parse "90", "1:30" or "1:02:03" into milliseconds. Empty text is 0.
 * Returns null when the text is not a valid time.
 */
export function parseDuration(text: string): number | null {
  const s = text.trim();
  if (!s) return 0;
  if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(s)) return null;
  const parts = s.split(':').map(Number);
  let sec = 0;
  for (const p of parts) sec = sec * 60 + p;
  return Math.round(sec * 1000);
}

/** Inverse of parseDuration, always "m:ss" or "h:mm:ss" (empty for 0). */
export function durationInput(ms: number): string {
  return ms > 0 ? formatDuration(ms) : '';
}
