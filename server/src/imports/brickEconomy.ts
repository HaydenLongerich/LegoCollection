import { parse } from 'csv-parse/sync';
import { MAX_IMPORT_BYTES, MAX_IMPORT_ROWS, type BrickEconomyRecord, type Condition } from '@brickledger/shared';
import { BadRequestError } from '../http/errors.js';

const REQUIRED_COLUMNS = ['Number', 'Theme', 'Year', 'Paid', 'Value', 'Condition'];
const NAME_COLUMNS = ['SetName', 'Name'];

export interface BrickEconomyBatch {
  records: BrickEconomyRecord[];
  skippedRows: number;
}

/** Parse a BrickEconomy "Sets" CSV export. Never trusts the file: size, rows and amounts are all bounded. */
export function readBrickEconomyCsv(file: Buffer): BrickEconomyBatch {
  if (file.byteLength > MAX_IMPORT_BYTES)
    throw new BadRequestError('This CSV is too large to import safely (50 MB maximum).');
  let rows: Record<string, string>[];
  let headerList: string[] = [];
  try {
    rows = parse(file.toString('utf8'), {
      columns: (header: string[]) => (headerList = header.map((name) => name.trim())),
      bom: true,
      skip_empty_lines: true,
      relax_column_count: true,
      to_line: MAX_IMPORT_ROWS + 2,
    }) as Record<string, string>[];
  } catch {
    throw new BadRequestError('This file could not be read as a CSV.');
  }
  const headers = new Set(headerList);
  if (REQUIRED_COLUMNS.some((column) => !headers.has(column)) || !NAME_COLUMNS.some((column) => headers.has(column))) {
    throw new BadRequestError(
      'This does not look like a BrickEconomy Sets export. Expected columns: Number, Theme, Subtheme, Year, SetName, Retail, Paid, Value, Condition, Date, Notes',
    );
  }
  if (rows.length > MAX_IMPORT_ROWS)
    throw new BadRequestError('This CSV has too many rows to import safely (100,000 maximum).');

  const records: BrickEconomyRecord[] = [];
  let skippedRows = 0;
  for (const row of rows) {
    const setNumber = (row.Number ?? '').trim();
    const title = NAME_COLUMNS.map((column) => (row[column] ?? '').trim()).find(Boolean) ?? '';
    if (!setNumber || !title) {
      skippedRows += 1;
      continue;
    }
    const notes = (row.Notes ?? '').trim();
    records.push({
      set_number: setNumber.slice(0, 40),
      title: title.slice(0, 300),
      theme: (row.Theme ?? '').trim().slice(0, 120),
      condition: mapCondition(row.Condition ?? ''),
      purchase_price: parseAmount(row.Paid ?? ''),
      estimated_value: parseAmount(row.Value ?? ''),
      notes: notes === 'Imported from BrickEconomy' ? '' : notes.slice(0, 5000),
    });
  }
  return { records, skippedRows };
}

export function parseAmount(value: string): number {
  const clean = value.trim().replace(/[$,]/g, '');
  if (!clean) return 0;
  const amount = Number(clean);
  return Number.isFinite(amount) && amount >= 0 ? Math.min(amount, 10_000_000) : 0;
}

export function mapCondition(value: string): Condition {
  const key = value.trim().toLowerCase().replace(/\s+/g, '');
  const mapping: Record<string, Condition> = {
    new: 'New',
    sealed: 'Sealed',
    usedcomplete: 'Collection',
    usedasnew: 'Used',
    usedincomplete: 'Incomplete',
    incomplete: 'Incomplete',
    used: 'Used',
  };
  return mapping[key] ?? 'Used';
}
