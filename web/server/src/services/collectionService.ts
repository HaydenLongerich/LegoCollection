import {
  SPEED_CHAMPIONS_VARIANTS,
  type CollectionQuery,
  type CollectionSet,
  type GallerySet,
  type MissingSet,
  type MyCollectionData,
  type SetInput,
  type SetsSummary,
  type SpeedChampionsVariant,
  type Totals,
} from '@brickledger/shared';
import type { Catalog } from '../catalog/catalog.js';
import { speedChampionsBrand, speedChampionsVariant } from '../catalog/speedChampions.js';
import type { CollectionRepository, CollectionRow } from '../db/collectionRepository.js';
import type { ImageService } from './imageService.js';
import { NotFoundError } from '../http/errors.js';

export function totalsOf(
  sets: Pick<CollectionSet, 'quantity' | 'purchase_price' | 'estimated_value' | 'pieces'>[],
): Totals {
  return sets.reduce<Totals>(
    (sum, set) => ({
      count: sum.count + 1,
      pieces: sum.pieces + set.pieces,
      paid: sum.paid + set.purchase_price * set.quantity,
      worth: sum.worth + set.estimated_value * set.quantity,
    }),
    { count: 0, pieces: 0, paid: 0, worth: 0 },
  );
}

export class CollectionService {
  constructor(
    private readonly repository: CollectionRepository,
    private readonly catalog: Catalog,
    private readonly images: ImageService,
  ) {}

  list(filters: Partial<CollectionQuery> = {}): CollectionSet[] {
    return this.repository.list(filters).map((row) => this.withPieces(row));
  }

  get(id: number): CollectionSet {
    const row = this.repository.get(id);
    if (!row) throw new NotFoundError('That set no longer exists. Refresh and try again.');
    return this.withPieces(row);
  }

  create(input: SetInput): CollectionSet {
    return this.get(this.repository.create(input));
  }

  update(id: number, input: SetInput): CollectionSet {
    if (!this.repository.update(id, input))
      throw new NotFoundError('That set no longer exists. Refresh and try again.');
    return this.get(id);
  }

  delete(id: number): void {
    if (!this.repository.delete(id)) throw new NotFoundError('That set no longer exists.');
  }

  createMany(inputs: SetInput[]): number {
    return this.repository.createMany(inputs);
  }

  availableToSell(): CollectionSet[] {
    return this.repository.availableToSell().map((row) => this.withPieces(row));
  }

  /** Header and section totals for the All Sets page. */
  summary(): SetsSummary {
    const all = this.list();
    const owned = all.filter((set) => set.status !== 'Sold');
    return {
      owned: totalsOf(owned),
      sections: {
        Keeping: totalsOf(all.filter((set) => set.status === 'Keeping')),
        'For sale': totalsOf(all.filter((set) => set.status === 'For sale')),
      },
    };
  }

  /** Everything the My Collection gallery needs: owned sets, missing Speed Champions, progress. */
  myCollection(): MyCollectionData {
    const sets: GallerySet[] = this.repository
      .list({ condition: 'Collection', sort: 'Alphabetical A-Z' })
      .map((row) => this.toGallerySet(row));

    const speedCatalogue = this.catalog
      .byTheme('Speed Champions')
      .map((record) => ({ record, variant: speedChampionsVariant(record) }))
      .filter((entry): entry is { record: (typeof entry)['record']; variant: SpeedChampionsVariant } =>
        Boolean(entry.variant),
      );
    const ownedNumbers = new Set(sets.map((set) => set.set_number.trim().toUpperCase()));
    const missing: MissingSet[] = speedCatalogue
      .filter(({ record }) => !ownedNumbers.has(record.set_number.toUpperCase()))
      .map(({ record, variant }) => ({
        ...record,
        variant,
        brand: speedChampionsBrand(record.name),
        has_image: this.images.hasImage(record.set_number),
      }));

    const ownedSpeed = sets.filter((set) => set.variant !== null);
    const variants = Object.fromEntries(
      SPEED_CHAMPIONS_VARIANTS.map((variant) => {
        const inVariant = speedCatalogue.filter((entry) => entry.variant === variant);
        return [
          variant,
          {
            owned: inVariant.filter(({ record }) => ownedNumbers.has(record.set_number.toUpperCase())).length,
            total: inVariant.length,
          },
        ];
      }),
    ) as MyCollectionData['speedChampions']['variants'];

    return {
      sets,
      missing,
      totals: { ...totalsOf(sets), built: sets.filter((set) => set.built).length },
      speedChampions: {
        owned: speedCatalogue.length - missing.length,
        total: speedCatalogue.length,
        built: ownedSpeed.filter((set) => set.built).length,
        pieces: ownedSpeed.reduce((sum, set) => sum + set.pieces, 0),
        variants,
      },
    };
  }

  private withPieces(row: CollectionRow): CollectionSet {
    const record = this.catalog.lookup(row.set_number);
    return { ...row, pieces: record ? record.parts * row.quantity : 0 };
  }

  private toGallerySet(row: CollectionRow): GallerySet {
    const record = this.catalog.lookup(row.set_number);
    const variant = record ? speedChampionsVariant(record) : null;
    return {
      ...this.withPieces(row),
      year: record?.year ?? null,
      catalog_parts: record ? record.parts : null,
      has_image: record ? this.images.hasImage(record.set_number) : false,
      variant,
      brand: record && variant ? speedChampionsBrand(record.name) : null,
    };
  }
}
