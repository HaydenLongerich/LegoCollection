import {
  COLLECTION_EXPORT_COLUMNS,
  type Accessory,
  type CollectionExportColumn,
  type CollectionSet,
  type Sale,
} from '@brickledger/shared';

type Cell = string | number | boolean | null | undefined;

const FORMULA_PREFIXES = ['=', '+', '-', '@', '＝', '＋', '－', '＠'];

/** Keep user-controlled text from being run as a spreadsheet formula. */
export function safeCsvValue(value: Cell): Cell {
  if (typeof value !== 'string') return value;
  const candidate = value.replace(/^[ \t\r\n]+/, '');
  return FORMULA_PREFIXES.some((prefix) => candidate.startsWith(prefix)) ? `\t${value}` : value;
}

function encodeCell(value: Cell): string {
  const safe = safeCsvValue(value);
  const text = safe === null || safe === undefined ? '' : String(safe);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** UTF-8 CSV with a BOM so Excel opens it with the right encoding. */
export function toCsv(headers: string[], rows: Cell[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(encodeCell).join(','));
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

const oneLine = (value: string) => value.split(/\s+/).filter(Boolean).join(' ');
const dollars = (value: number) =>
  `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function collectionCell(key: CollectionExportColumn, set: CollectionSet): Cell {
  switch (key) {
    case 'purchase_price':
    case 'estimated_value':
      return dollars(set[key]);
    case 'built':
      return set.built ? 'Built' : '';
    case 'disassembled':
      return set.disassembled ? 'Disassembled' : '';
    case 'has_box':
      return set.has_box ? 'Box' : '';
    case 'has_instructions':
      return set.has_instructions ? 'Instructions' : '';
    case 'created_at':
      return set.created_at.split(' ', 1)[0] ?? '';
    case 'notes':
      return oneLine(set.notes);
    default:
      return set[key];
  }
}

export function collectionCsv(sets: CollectionSet[], columns: CollectionExportColumn[]): string {
  const selected = COLLECTION_EXPORT_COLUMNS.filter((column) => columns.includes(column.key));
  return toCsv(
    selected.map((column) => column.label),
    sets.map((set) => selected.map((column) => collectionCell(column.key, set))),
  );
}

const SALE_COLUMNS = [
  'id',
  'collection_id',
  'platform',
  'sold_price',
  'fees',
  'shipping',
  'sold_on',
  'buyer',
  'notes',
  'created_at',
  'set_number',
  'title',
] as const;

export function salesCsv(sales: Sale[]): string {
  return toCsv(
    [...SALE_COLUMNS],
    sales.map((sale) => SALE_COLUMNS.map((column) => sale[column])),
  );
}

const ACCESSORY_COLUMNS = [
  ['kind', 'Type'],
  ['set_number', 'Set #'],
  ['title', 'Set Name'],
  ['theme', 'Theme'],
  ['condition', 'Condition'],
  ['location', 'Storage Location'],
  ['notes', 'Notes'],
] as const;

export function accessoriesCsv(accessories: Accessory[]): string {
  return toCsv(
    ACCESSORY_COLUMNS.map(([, label]) => label),
    accessories.map((item) => ACCESSORY_COLUMNS.map(([key]) => oneLine(String(item[key])))),
  );
}
