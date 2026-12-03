import type { DatabaseSync } from 'node:sqlite';
import type {
  Accessory,
  AccessoryCondition,
  AccessoryInput,
  AccessoryKind,
  AccessoryQuery,
  AccessorySort,
} from '@brickledger/shared';
import { normaliseTheme } from '../catalog/themes.js';

const ORDER_BY: Record<AccessorySort, string> = {
  'Alphabetical A-Z': 'title COLLATE NOCASE, set_number COLLATE NOCASE, id',
  'Alphabetical Z-A': 'title COLLATE NOCASE DESC, set_number COLLATE NOCASE, id',
  'Theme A-Z': 'theme COLLATE NOCASE, title COLLATE NOCASE, set_number COLLATE NOCASE, id',
  'Set number': 'set_number COLLATE NOCASE, title COLLATE NOCASE, id',
};

const COLUMNS = ['set_number', 'title', 'theme', 'condition', 'location', 'notes'] as const;

function toAccessory(row: Record<string, unknown>): Accessory {
  return {
    id: Number(row.id),
    kind: String(row.kind) as AccessoryKind,
    set_number: String(row.set_number ?? ''),
    title: String(row.title ?? ''),
    theme: String(row.theme ?? ''),
    condition: String(row.condition ?? 'Good') as AccessoryCondition,
    location: String(row.location ?? ''),
    notes: String(row.notes ?? ''),
    source_collection_id:
      row.source_collection_id === null || row.source_collection_id === undefined
        ? null
        : Number(row.source_collection_id),
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
  };
}

function values(input: AccessoryInput): string[] {
  const prepared = { ...input, theme: normaliseTheme(input.theme) };
  return COLUMNS.map((column) => prepared[column]);
}

export class AccessoriesRepository {
  constructor(private readonly db: DatabaseSync) {}

  list({ kind, query = '', sort = 'Alphabetical A-Z' }: AccessoryQuery): Accessory[] {
    const term = `%${query.trim()}%`;
    return this.db
      .prepare(
        `SELECT * FROM accessories WHERE kind = ? AND
           (set_number LIKE ? OR title LIKE ? OR theme LIKE ? OR condition LIKE ? OR location LIKE ? OR notes LIKE ?)
         ORDER BY ${ORDER_BY[sort]}`,
      )
      .all(kind, term, term, term, term, term, term)
      .map(toAccessory);
  }

  get(id: number): Accessory | undefined {
    const row = this.db.prepare('SELECT * FROM accessories WHERE id = ?').get(id);
    return row ? toAccessory(row) : undefined;
  }

  create(kind: AccessoryKind, input: AccessoryInput): number {
    const result = this.db
      .prepare(`INSERT INTO accessories (kind, ${COLUMNS.join(', ')}) VALUES (?, ${COLUMNS.map(() => '?').join(', ')})`)
      .run(kind, ...values(input));
    return Number(result.lastInsertRowid);
  }

  update(id: number, input: AccessoryInput): boolean {
    const assignments = COLUMNS.map((column) => `${column} = ?`).join(', ');
    const result = this.db
      .prepare(`UPDATE accessories SET ${assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
      .run(...values(input), id);
    return result.changes > 0;
  }

  delete(id: number): boolean {
    return this.db.prepare('DELETE FROM accessories WHERE id = ?').run(id).changes > 0;
  }
}
