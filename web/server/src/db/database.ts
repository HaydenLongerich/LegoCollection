import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { normaliseTheme } from '../catalog/themes.js';

export type Row = Record<string, SQLInputValue>;

/**
 * Schema is identical to the desktop app's, so an existing brickledger.db
 * opens here unchanged (and the desktop app can still open this one).
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS collection (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    set_number TEXT NOT NULL,
    title TEXT NOT NULL,
    theme TEXT DEFAULT '',
    condition TEXT NOT NULL DEFAULT 'Used',
    quantity INTEGER NOT NULL DEFAULT 1,
    purchase_price REAL NOT NULL DEFAULT 0,
    estimated_value REAL NOT NULL DEFAULT 0,
    target_price REAL NOT NULL DEFAULT 0,
    location TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Keeping',
    notes TEXT DEFAULT '',
    built INTEGER NOT NULL DEFAULT 0,
    disassembled INTEGER NOT NULL DEFAULT 0,
    has_box INTEGER NOT NULL DEFAULT 0,
    has_instructions INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    collection_id INTEGER,
    platform TEXT NOT NULL DEFAULT 'Other',
    sold_price REAL NOT NULL DEFAULT 0,
    fees REAL NOT NULL DEFAULT 0,
    shipping REAL NOT NULL DEFAULT 0,
    sold_on TEXT NOT NULL,
    buyer TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(collection_id) REFERENCES collection(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_collection_status ON collection(status);
CREATE INDEX IF NOT EXISTS idx_sales_sold_on ON sales(sold_on);

CREATE TABLE IF NOT EXISTS accessories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL CHECK(kind IN ('Box', 'Instructions')),
    set_number TEXT NOT NULL CHECK(length(trim(set_number)) > 0),
    title TEXT NOT NULL CHECK(length(trim(title)) > 0),
    theme TEXT NOT NULL DEFAULT '',
    condition TEXT NOT NULL DEFAULT 'Good',
    location TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    source_collection_id INTEGER REFERENCES collection(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(kind, source_collection_id)
);
CREATE INDEX IF NOT EXISTS idx_accessories_kind ON accessories(kind);
`;

const AUTOMATIC_NOTE = /^(Subtheme|Year|Retail|Collection date):\s*/i;

/** Strip notes BrickEconomy generates automatically, keeping only what the user wrote. */
export function cleanCollectionNotes(value: unknown): string {
  const notes = String(value ?? '').replaceAll('Imported from BrickEconomy', '');
  return notes
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !AUTOMATIC_NOTE.test(line))
    .join('\n');
}

export function openDatabase(file: string): DatabaseSync {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec('PRAGMA trusted_schema = OFF');
  db.exec('PRAGMA secure_delete = ON');
  db.exec('PRAGMA busy_timeout = 5000');
  migrate(db);
  return db;
}

/** Run `work` inside a transaction, rolling back on any error. */
export function transaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function migrate(db: DatabaseSync): void {
  db.exec(SCHEMA);
  const columns = new Set(
    db
      .prepare('PRAGMA table_info(collection)')
      .all()
      .map((row) => String(row.name)),
  );
  for (const column of ['built', 'disassembled', 'has_box', 'has_instructions']) {
    if (!columns.has(column)) db.exec(`ALTER TABLE collection ADD COLUMN ${column} INTEGER NOT NULL DEFAULT 0`);
  }
  transaction(db, () => {
    db.exec("UPDATE collection SET condition = 'Used' WHERE condition = 'Used + B&I'");
    db.exec("UPDATE collection SET condition = 'Collection' WHERE condition = 'Complete'");

    const noisy = db
      .prepare(
        `SELECT id, notes FROM collection
         WHERE notes LIKE ? OR notes LIKE ? OR notes LIKE ? OR notes LIKE ? OR notes LIKE ?`,
      )
      .all('%Imported from BrickEconomy%', '%Subtheme:%', '%Year:%', '%Retail:%', '%Collection date:%');
    const updateNotes = db.prepare('UPDATE collection SET notes = ? WHERE id = ?');
    for (const row of noisy) updateNotes.run(cleanCollectionNotes(row.notes), row.id as number);

    const updateTheme = db.prepare('UPDATE collection SET theme = ? WHERE LOWER(theme) = ?');
    for (const original of ['cuusoo', 'lego ideas', 'lego ideas and cuusoo', 'ultimate collector series']) {
      updateTheme.run(normaliseTheme(original), original);
    }
  });
}
