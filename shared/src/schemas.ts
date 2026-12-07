import { z } from 'zod';
import {
  ACCESSORY_CONDITIONS,
  ACCESSORY_KINDS,
  ACCESSORY_SORTS,
  BUILT_FILTERS,
  COLLECTION_EXPORT_KEYS,
  COLLECTION_SORTS,
  CONDITIONS,
  STATUSES,
} from './constants.js';

const text = (max: number) => z.string().trim().max(max);
const money = z.coerce
  .number()
  .refine(Number.isFinite, 'Must be a valid amount.')
  .min(0, 'Amounts cannot be negative.')
  .max(10_000_000, 'That amount is too large.');
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the YYYY-MM-DD date format.')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, 'That date does not exist.');
const flag = z.coerce.boolean();

export const setInputSchema = z.object({
  set_number: text(40).min(1, 'Set number is required.'),
  title: text(300).min(1, 'Set name is required.'),
  theme: text(120).default(''),
  condition: z.enum(CONDITIONS).default('Used'),
  purchase_price: money.default(0),
  estimated_value: money.default(0),
  status: z.enum(STATUSES).default('Keeping'),
  notes: text(5000).default(''),
  built: flag.default(false),
  disassembled: flag.default(false),
  has_box: flag.default(false),
  has_instructions: flag.default(false),
});
export type SetInput = z.infer<typeof setInputSchema>;

export const collectionQuerySchema = z.object({
  query: text(200).default(''),
  status: z.enum(['All', ...STATUSES]).default('All'),
  condition: z.enum(['All', ...CONDITIONS]).default('All'),
  built: z.enum(BUILT_FILTERS).default('All'),
  sort: z.enum(COLLECTION_SORTS).default('Status then A-Z'),
});
export type CollectionQuery = z.infer<typeof collectionQuerySchema>;

export const collectionExportQuerySchema = collectionQuerySchema.extend({
  columns: z
    .preprocess(
      (value) => (typeof value === 'string' ? value.split(',').filter(Boolean) : value),
      z.array(z.enum(COLLECTION_EXPORT_KEYS)).min(1, 'Choose at least one column.'),
    )
    .default([...COLLECTION_EXPORT_KEYS]),
});
export type CollectionExportQuery = z.infer<typeof collectionExportQuerySchema>;

/** A new sale. Either an owned set, a catalogue set (added as sold), or neither (standalone). */
export const saleCreateSchema = z.object({
  collection_id: z.coerce.number().int().positive().nullable().default(null),
  catalog_set_number: text(40).nullable().default(null),
  platform: text(80).min(1).default('Facebook Marketplace'),
  sold_price: money,
  item_cost: money,
  sold_on: isoDate,
});
export type SaleCreateInput = z.infer<typeof saleCreateSchema>;

export const saleUpdateSchema = z.object({
  platform: text(80).min(1),
  sold_price: money,
  item_cost: money,
  sold_on: isoDate,
});
export type SaleUpdateInput = z.infer<typeof saleUpdateSchema>;

export const accessoryKindSchema = z.enum(ACCESSORY_KINDS);

export const accessoryInputSchema = z.object({
  set_number: text(40).min(1, 'Set number is required.'),
  title: text(300).min(1, 'Set name is required.'),
  theme: text(120).default(''),
  condition: z.enum(ACCESSORY_CONDITIONS).default('Good'),
  location: text(200).default(''),
  notes: text(5000).default(''),
});
export type AccessoryInput = z.infer<typeof accessoryInputSchema>;

export const accessoryQuerySchema = z.object({
  kind: accessoryKindSchema,
  query: text(200).default(''),
  sort: z.enum(ACCESSORY_SORTS).default('Alphabetical A-Z'),
});
export type AccessoryQuery = z.infer<typeof accessoryQuerySchema>;

export const catalogSearchSchema = z.object({
  query: text(200).default(''),
  theme: text(120).default('All themes'),
  limit: z.coerce.number().int().min(1).max(500).default(250),
});

export const brickEconomyRecordSchema = z.object({
  set_number: text(40).min(1),
  title: text(300).min(1),
  theme: text(120),
  condition: z.enum(CONDITIONS),
  purchase_price: money,
  estimated_value: money,
  notes: text(5000),
});
export type BrickEconomyRecord = z.infer<typeof brickEconomyRecordSchema>;

export const brickEconomyCommitSchema = z.object({
  status: z.enum(['Keeping', 'For sale']),
  records: z.array(brickEconomyRecordSchema).min(1).max(100_000),
});

export const spreadsheetSaleSchema = z.object({
  title: text(300).min(1),
  set_number: text(40).min(1),
  retired: text(120),
  purchase_price: money,
  condition: z.enum(CONDITIONS),
  sold_price: money,
  net_profit: z.coerce.number().refine(Number.isFinite).min(-10_000_000).max(10_000_000),
  notes: text(5000),
});
export type SpreadsheetSale = z.infer<typeof spreadsheetSaleSchema>;

export const spreadsheetCommitSchema = z.object({
  records: z.array(spreadsheetSaleSchema).min(1).max(100_000),
});
