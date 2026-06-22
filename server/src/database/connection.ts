import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import fs from 'fs';

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'ecommerce.db');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    dbInstance = new DatabaseSync(DB_PATH);
    try { dbInstance.exec('PRAGMA journal_mode = WAL'); } catch { /* ignore */ }
    try { dbInstance.exec('PRAGMA foreign_keys = ON'); } catch { /* ignore */ }
  }
  return dbInstance;
}

export function closeDb(): void {
  if (dbInstance) {
    try {
      (dbInstance as any).close?.();
    } catch { /* ignore */ }
    dbInstance = null;
  }
}

export function getDbPath(): string {
  return DB_PATH;
}
