import type { DatabaseSync } from 'node:sqlite';
import type { Sale, SaleCreateInput, SaleUpdateInput, SpreadsheetSale } from '@brickledger/shared';
import type { Catalog } from '../catalog/catalog.js';
import type { CollectionRepository } from '../db/collectionRepository.js';
import { transaction } from '../db/database.js';
import type { SalesRepository } from '../db/salesRepository.js';
import { BadRequestError, NotFoundError } from '../http/errors.js';

export class SalesService {
  constructor(
    private readonly db: DatabaseSync,
    private readonly sales: SalesRepository,
    private readonly collection: CollectionRepository,
    private readonly catalog: Catalog,
  ) {}

  list(): Sale[] {
    return this.sales.list();
  }

  get(id: number): Sale {
    const sale = this.sales.get(id);
    if (!sale) throw new NotFoundError('That sale no longer exists.');
    return sale;
  }

  /**
   * Record a sale for an owned set, for a catalogue set (added to the ledger
   * as already sold), or as a standalone sale with no set.
   */
  create(input: SaleCreateInput): Sale {
    const id = transaction(this.db, () => {
      let collectionId = input.collection_id;
      if (collectionId !== null) {
        const set = this.collection.get(collectionId);
        if (!set) throw new NotFoundError('That set no longer exists. Refresh and try again.');
        if (set.status === 'Sold') throw new BadRequestError('This set is already marked as sold.');
      } else if (input.catalog_set_number) {
        const record = this.catalog.lookup(input.catalog_set_number);
        if (!record) throw new BadRequestError('That set is not in the catalogue.');
        collectionId = this.collection.create({
          set_number: record.set_number,
          title: record.name,
          theme: record.theme,
          condition: 'Used',
          purchase_price: input.item_cost,
          estimated_value: input.sold_price,
          status: 'Sold',
          notes: 'Added from set catalogue while recording sale',
          built: false,
          disassembled: false,
          has_box: false,
          has_instructions: false,
        });
      }
      return this.sales.create({ ...input, collection_id: collectionId });
    });
    return this.get(id);
  }

  update(id: number, input: SaleUpdateInput): Sale {
    if (!this.sales.update(id, input)) throw new NotFoundError('That sale no longer exists.');
    return this.get(id);
  }

  delete(id: number): void {
    if (!this.sales.delete(id)) throw new NotFoundError('That sale no longer exists.');
  }

  importSpreadsheet(records: SpreadsheetSale[], soldOn: string): number {
    return this.sales.importSpreadsheet(records, soldOn);
  }
}
