import type { DatabaseSync } from 'node:sqlite';
import type { ActivityEvent, DashboardMetrics } from '@brickledger/shared';

export class DashboardRepository {
  constructor(private readonly db: DatabaseSync) {}

  metrics(): DashboardMetrics {
    const owned = this.db
      .prepare(
        `SELECT
           COUNT(*) AS items,
           COALESCE(SUM(quantity), 0) AS piecesets,
           COALESCE(SUM(purchase_price * quantity), 0) AS paid,
           COALESCE(SUM(estimated_value * quantity), 0) AS value,
           COALESCE(SUM(CASE WHEN status = 'For sale' THEN estimated_value * quantity ELSE 0 END), 0) AS listed,
           COALESCE(SUM(CASE WHEN status = 'For sale' THEN purchase_price * quantity ELSE 0 END), 0) AS listed_paid
         FROM collection WHERE status != 'Sold'`,
      )
      .get();
    const sales = this.db
      .prepare('SELECT COALESCE(SUM(sold_price - fees - shipping), 0) AS net_sales, COUNT(*) AS sales_count FROM sales')
      .get();
    return {
      items: Number(owned?.items ?? 0),
      piecesets: Number(owned?.piecesets ?? 0),
      paid: Number(owned?.paid ?? 0),
      value: Number(owned?.value ?? 0),
      listed: Number(owned?.listed ?? 0),
      listed_paid: Number(owned?.listed_paid ?? 0),
      net_sales: Number(sales?.net_sales ?? 0),
      sales_count: Number(sales?.sales_count ?? 0),
    };
  }

  /** Every set added and every sale, newest first. */
  activity(): ActivityEvent[] {
    return this.db
      .prepare(
        `SELECT * FROM (
           SELECT 'set' AS kind, id, set_number, title, theme, condition, status, built, quantity,
                  created_at AS happened_at, purchase_price AS amount, estimated_value AS value, '' AS context
           FROM collection
           UNION ALL
           SELECT 'sale' AS kind, sales.id, COALESCE(collection.set_number, ''),
                  COALESCE(collection.title, 'Standalone sale'), COALESCE(collection.theme, ''),
                  COALESCE(collection.condition, ''), 'Sold', COALESCE(collection.built, 0), 1,
                  sold_on, sold_price, sold_price - fees - shipping, platform
           FROM sales LEFT JOIN collection ON collection.id = sales.collection_id
         ) ORDER BY happened_at DESC, id DESC`,
      )
      .all()
      .map((row) => ({
        kind: row.kind === 'sale' ? 'sale' : 'set',
        id: Number(row.id),
        set_number: String(row.set_number ?? ''),
        title: String(row.title ?? ''),
        theme: String(row.theme ?? ''),
        condition: String(row.condition ?? ''),
        status: String(row.status ?? ''),
        built: Boolean(Number(row.built ?? 0)),
        quantity: Number(row.quantity ?? 1),
        happened_at: String(row.happened_at ?? ''),
        amount: Number(row.amount ?? 0),
        value: Number(row.value ?? 0),
        context: String(row.context ?? ''),
      }));
  }
}
