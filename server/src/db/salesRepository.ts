import type { DatabaseSync } from 'node:sqlite';
import { money, type Sale, type SpreadsheetSale } from '@brickledger/shared';
import { transaction } from './database.js';

export interface NewSale {
  collection_id: number | null;
  platform: string;
  sold_price: number;
  /** BrickLedger stores the item cost in `fees`, so "you kept" = sold − cost. */
  item_cost: number;
  sold_on: string;
}

const SELECT_SALE = `
  SELECT sales.*, collection.set_number AS set_number, collection.title AS title
  FROM sales LEFT JOIN collection ON collection.id = sales.collection_id`;

export function toSale(row: Record<string, unknown>): Sale {
  const soldPrice = Number(row.sold_price ?? 0);
  const fees = Number(row.fees ?? 0);
  const shipping = Number(row.shipping ?? 0);
  return {
    id: Number(row.id),
    collection_id: row.collection_id === null || row.collection_id === undefined ? null : Number(row.collection_id),
    platform: String(row.platform ?? ''),
    sold_price: soldPrice,
    fees,
    shipping,
    sold_on: String(row.sold_on ?? ''),
    buyer: String(row.buyer ?? ''),
    notes: String(row.notes ?? ''),
    created_at: String(row.created_at ?? ''),
    set_number: row.set_number === null || row.set_number === undefined ? null : String(row.set_number),
    title: row.title === null || row.title === undefined ? null : String(row.title),
    costs: fees + shipping,
    net: soldPrice - fees - shipping,
  };
}

export class SalesRepository {
  constructor(private readonly db: DatabaseSync) {}

  list(): Sale[] {
    return this.db.prepare(`${SELECT_SALE} ORDER BY sold_on DESC, sales.id DESC`).all().map(toSale);
  }

  get(id: number): Sale | undefined {
    const row = this.db.prepare(`${SELECT_SALE} WHERE sales.id = ?`).get(id);
    return row ? toSale(row) : undefined;
  }

  /** Record a sale and mark its set as sold. Call inside a transaction when combined with other writes. */
  create(sale: NewSale): number {
    const result = this.db
      .prepare(
        `INSERT INTO sales (collection_id, platform, sold_price, fees, shipping, sold_on, buyer, notes)
         VALUES (?, ?, ?, ?, 0, ?, '', ?)`,
      )
      .run(
        sale.collection_id,
        sale.platform,
        sale.sold_price,
        sale.item_cost,
        sale.sold_on,
        `Item cost: ${money(sale.item_cost)}`,
      );
    if (sale.collection_id) {
      this.db
        .prepare("UPDATE collection SET status = 'Sold', updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .run(sale.collection_id);
    }
    return Number(result.lastInsertRowid);
  }

  update(id: number, sale: Omit<NewSale, 'collection_id'>): boolean {
    const result = this.db
      .prepare(
        `UPDATE sales SET platform = ?, sold_price = ?, fees = ?, shipping = 0, sold_on = ?, notes = ?
         WHERE id = ?`,
      )
      .run(sale.platform, sale.sold_price, sale.item_cost, sale.sold_on, `Item cost: ${money(sale.item_cost)}`, id);
    return result.changes > 0;
  }

  /** Delete a sale; if it was the set's only sale, the set goes back to "For sale". */
  delete(id: number): boolean {
    const sale = this.get(id);
    if (!sale) return false;
    transaction(this.db, () => {
      this.db.prepare('DELETE FROM sales WHERE id = ?').run(id);
      if (sale.collection_id) {
        const remaining = this.db
          .prepare('SELECT COUNT(*) AS total FROM sales WHERE collection_id = ?')
          .get(sale.collection_id);
        if (Number(remaining?.total ?? 0) === 0) {
          this.db
            .prepare(
              `UPDATE collection SET status = 'For sale', updated_at = CURRENT_TIMESTAMP
               WHERE id = ? AND status = 'Sold'`,
            )
            .run(sale.collection_id);
        }
      }
    });
    return true;
  }

  /**
   * Import sold-set rows from the owner's spreadsheet. The sheet stores net profit
   * rather than fees, so the imported cost goes in `fees` and "you kept" matches it.
   */
  importSpreadsheet(records: SpreadsheetSale[], soldOn: string): number {
    const insertSet = this.db.prepare(
      `INSERT INTO collection (set_number, title, theme, condition, quantity, purchase_price, estimated_value, status, notes)
       VALUES (?, ?, '', ?, 1, ?, ?, 'Sold', ?)`,
    );
    const insertSale = this.db.prepare(
      `INSERT INTO sales (collection_id, platform, sold_price, fees, shipping, sold_on, buyer, notes)
       VALUES (?, 'Spreadsheet import', ?, ?, 0, ?, '', ?)`,
    );
    return transaction(this.db, () => {
      for (const record of records) {
        const notes = ['Imported from personal LEGO spreadsheet'];
        if (record.retired) notes.push(`Retired: ${record.retired}`);
        if (record.notes) notes.push(record.notes);
        const setId = insertSet.run(
          record.set_number,
          record.title,
          record.condition,
          record.purchase_price,
          record.sold_price,
          notes.join('\n'),
        ).lastInsertRowid;
        insertSale.run(
          setId,
          record.sold_price,
          Math.max(record.sold_price - record.net_profit, 0),
          soldOn,
          `Imported net profit: ${money(record.net_profit)} CAD`,
        );
      }
      return records.length;
    });
  }
}
