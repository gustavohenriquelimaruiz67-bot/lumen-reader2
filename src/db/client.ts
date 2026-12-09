import * as SQLite from 'expo-sqlite';
import { MIGRATIONS } from './schema';

const DB_NAME = 'lumen.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function open(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrate(db);
  return db;
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
    });
    version += 1;
    await db.execAsync(`PRAGMA user_version = ${version}`);
  }
}

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = open().catch((e) => {
      dbPromise = null;
      throw e;
    });
  }
  return dbPromise;
}

export type Param = string | number | null;

export async function all<T>(sql: string, params: Param[] = []): Promise<T[]> {
  const db = await getDb();
  return db.getAllAsync<T>(sql, params);
}

export async function first<T>(sql: string, params: Param[] = []): Promise<T | null> {
  const db = await getDb();
  return (await db.getFirstAsync<T>(sql, params)) ?? null;
}

export async function run(
  sql: string,
  params: Param[] = [],
): Promise<{ lastInsertRowId: number; changes: number }> {
  const db = await getDb();
  const r = await db.runAsync(sql, params);
  return { lastInsertRowId: r.lastInsertRowId, changes: r.changes };
}

export async function transaction(fn: (db: SQLite.SQLiteDatabase) => Promise<void>): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await fn(db);
  });
}

/** Meta key/value helpers (also used by the settings store). */
export async function getMeta(key: string): Promise<string | null> {
  const r = await first<{ value: string | null }>('SELECT value FROM Meta WHERE key = ?', [key]);
  return r?.value ?? null;
}

export async function setMeta(key: string, value: string | null): Promise<void> {
  await run('INSERT INTO Meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [
    key,
    value,
  ]);
}

/** Escape a user string for use inside a LIKE pattern (ESCAPE '\\'). */
export function likeEscape(q: string): string {
  return q.replace(/[\\%_]/g, (m) => '\\' + m);
}
