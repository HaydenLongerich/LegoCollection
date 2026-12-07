import type { AccessoryCondition, AccessoryKind, Condition, SpeedChampionsVariant, Status } from './constants.js';
import type { BrickEconomyRecord, SpreadsheetSale } from './schemas.js';

export interface CatalogSet {
  set_number: string;
  name: string;
  year: number | null;
  theme: string;
  parts: number;
  image_url: string;
}

export interface CollectionSet {
  id: number;
  set_number: string;
  title: string;
  theme: string;
  condition: Condition;
  quantity: number;
  purchase_price: number;
  estimated_value: number;
  status: Status;
  notes: string;
  built: boolean;
  disassembled: boolean;
  has_box: boolean;
  has_instructions: boolean;
  created_at: string;
  updated_at: string;
  /** Pieces from the catalogue (part count × quantity); 0 when the set is unknown. */
  pieces: number;
}

/** A collection set enriched with catalogue details for the gallery. */
export interface GallerySet extends CollectionSet {
  year: number | null;
  catalog_parts: number | null;
  has_image: boolean;
  variant: SpeedChampionsVariant | null;
  brand: string | null;
}

export interface MissingSet extends CatalogSet {
  variant: SpeedChampionsVariant;
  brand: string;
  has_image: boolean;
}

export interface Totals {
  count: number;
  pieces: number;
  paid: number;
  worth: number;
}

export interface SetsSummary {
  /** Every set still owned (sold sets excluded). */
  owned: Totals;
  sections: Record<'Keeping' | 'For sale', Totals>;
}

export interface MyCollectionData {
  sets: GallerySet[];
  missing: MissingSet[];
  totals: Totals & { built: number };
  speedChampions: {
    owned: number;
    total: number;
    built: number;
    pieces: number;
    variants: Record<SpeedChampionsVariant, { owned: number; total: number }>;
  };
}

export interface Sale {
  id: number;
  collection_id: number | null;
  platform: string;
  sold_price: number;
  fees: number;
  shipping: number;
  sold_on: string;
  buyer: string;
  notes: string;
  created_at: string;
  set_number: string | null;
  title: string | null;
  /** fees + shipping (fees holds the item cost). */
  costs: number;
  /** sold_price − costs. */
  net: number;
}

export interface Accessory {
  id: number;
  kind: AccessoryKind;
  set_number: string;
  title: string;
  theme: string;
  condition: AccessoryCondition;
  location: string;
  notes: string;
  source_collection_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface DashboardMetrics {
  items: number;
  piecesets: number;
  paid: number;
  value: number;
  listed: number;
  listed_paid: number;
  net_sales: number;
  sales_count: number;
}

export interface ActivityEvent {
  kind: 'set' | 'sale';
  id: number;
  set_number: string;
  title: string;
  theme: string;
  condition: string;
  status: string;
  built: boolean;
  quantity: number;
  happened_at: string;
  amount: number;
  value: number;
  context: string;
}

export interface DashboardData {
  metrics: DashboardMetrics;
  recentSales: Sale[];
  activity: ActivityEvent[];
}

export interface ImportPreview<T> {
  fileName: string;
  records: T[];
  skippedRows: number;
}

export type BrickEconomyPreview = ImportPreview<BrickEconomyRecord>;
export type SpreadsheetPreview = ImportPreview<SpreadsheetSale>;

export interface SystemInfo {
  databasePath: string;
  catalogAvailable: boolean;
  catalogSize: number;
}

export interface ApiErrorBody {
  error: string;
  details?: { path: string; message: string }[];
}
