import type { DatabaseSync } from 'node:sqlite';
import type { CollectionQuery, CollectionSet, CollectionSort, Condition, SetInput, Status } from '@brickledger/shared';
import { normaliseTheme } from '../catalog/themes.js';
import { cleanCollectionNotes, transaction } from './database.js';

/** A collection row as stored, before catalogue enrichment. */
export type CollectionRow = Omit<CollectionSet, 'pieces'>;

const ORDER_BY: Record<CollectionSort, string> = {
  'Alphabetical A-Z': 'title COLLATE NOCASE ASC, set_number COLLATE NOCASE ASC',
  'Alphabetical Z-A': 'title COLLATE NOCASE DESC, set_number COLLATE NOCASE ASC',
  'Status then A-Z': "status = 'Sold', status COLLATE NOCASE ASC, title COLLATE NOCASE ASC",
  'Theme A-Z': 'theme COLLATE NOCASE ASC, title COLLATE NOCASE ASC, set_number COLLATE NOCASE ASC',
  'Highest paid': 'purchase_price DESC, title COLLATE NOCASE ASC',
  'Lowest paid': 'purchase_price ASC, title COLLATE NOCASE ASC',
  'Highest value': 'estimated_value DESC, title COLLATE NOCASE ASC',
  'Lowest value': 'estimated_value ASC, title COLLATE NOCASE ASC',
  'Newest added': 'created_at DESC, id DESC',
  'Oldest added': 'created_at ASC, id ASC',
};

const WRITE_COLUMNS = [
  'set_number',
  'title',
  'theme',
  'condition',
  'quantity',
  'purchase_price',
  'estimated_value',
  'status',
  'notes',
  'built',
  'disassembled',
  'has_box',
  'has_instructions',
] as const;

export function toCollectionRow(row: Record<string, unknown>): CollectionRow {
  return {
    id: Number(row.id),
    set_number: String(row.set_number ?? ''),
    title: String(row.title ?? ''),
    theme: String(row.theme ?? ''),
    condition: String(row.condition ?? 'Used') as Condition,
    quantity: Math.max(Number(row.quantity ?? 1) || 1, 1),
    purchase_price: Number(row.purchase_price ?? 0),
    estimated_value: Number(row.estimated_value ?? 0),
    status: String(row.status ?? 'Keeping') as Status,
    notes: String(row.notes ?? ''),
    built: Boolean(Number(row.built ?? 0)),
    disassembled: Boolean(Number(row.disassembled ?? 0)),
    has_box: Boolean(Number(row.has_box ?? 0)),
    has_instructions: Boolean(Number(row.has_instructions ?? 0)),
    created_at: String(row.created_at ?? ''),
    updated_at: String(row.updated_at ?? ''),
  };
}

function writeValues(input: SetInput): (string | number)[] {
  const prepared: Record<(typeof WRITE_COLUMNS)[number], string | number> = {
    set_number: input.set_number,
    title: input.title,
    theme: normaliseTheme(input.theme),
    condition: input.condition,
    quantity: 1,
    purchase_price: input.purchase_price,
    estimated_value: input.estimated_value,
    status: input.status,
    notes: cleanCollectionNotes(input.notes),
    built: input.built ? 1 : 0,
    disassembled: input.disassembled ? 1 : 0,
    has_box: input.has_box ? 1 : 0,
    has_instructions: input.has_instructions ? 1 : 0,
  };
  return WRITE_COLUMNS.map((column) => prepared[column]);
}

export class CollectionRepository {
  constructor(private readonly db: DatabaseSync) {}

  list(filters: Partial<CollectionQuery> = {}): CollectionRow[] {
    const where: string[] = [];
    const params: (string | number)[] = [];
    const query = filters.query?.trim();
    if (query) {
      where.push('(set_number LIKE ? OR title LIKE ? OR theme LIKE ? OR notes LIKE ?)');
      const wildcard = `%${query}%`;
      params.push(wildcard, wildcard, wildcard, wildcard);
    }
    if (filters.status && filters.status !== 'All') {
      where.push('status = ?');
      params.push(filters.status);
    }
    if (filters.condition && filters.condition !== 'All') {
      where.push('condition = ?');
      params.push(filters.condition);
    }
    if (filters.built === 'Built') where.push('built = 1');
    if (filters.built === 'Not built') where.push('built = 0');
    const orderBy = ORDER_BY[filters.sort ?? 'Status then A-Z'];
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    return this.db
      .prepare(`SELECT * FROM collection ${clause} ORDER BY ${orderBy}`)
      .all(...params)
      .map(toCollectionRow);
  }

  get(id: number): CollectionRow | undefined {
    const row = this.db.prepare('SELECT * FROM collection WHERE id = ?').get(id);
    return row ? toCollectionRow(row) : undefined;
  }

  create(input: SetInput): number {
    const result = this.db
      .prepare(
        `INSERT INTO collection (${WRITE_COLUMNS.join(', ')}) VALUES (${WRITE_COLUMNS.map(() => '?').join(', ')})`,
      )
      .run(...writeValues(input));
    return Number(result.lastInsertRowid);
  }

  /** Insert an import batch in a single transaction. */
  createMany(inputs: SetInput[]): number {
    if (!inputs.length) return 0;
    return transaction(this.db, () => {
      for (const input of inputs) this.create(input);
      return inputs.length;
    });
  }

  update(id: number, input: SetInput): boolean {
    const assignments = WRITE_COLUMNS.map((column) => `${column} = ?`).join(', ');
    const result = this.db
      .prepare(`UPDATE collection SET ${assignments}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
      .run(...writeValues(input), id);
    return result.changes > 0;
  }

  delete(id: number): boolean {
    return this.db.prepare('DELETE FROM collection WHERE id = ?').run(id).changes > 0;
  }

  availableToSell(): CollectionRow[] {
    return this.db
      .prepare("SELECT * FROM collection WHERE status != 'Sold' ORDER BY title COLLATE NOCASE")
      .all()
      .map(toCollectionRow);
  }
}
