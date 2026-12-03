import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import { unzipSync } from 'fflate';
import { MAX_IMPORT_BYTES, MAX_IMPORT_ROWS, type Condition, type SpreadsheetSale } from '@brickledger/shared';
import { BadRequestError } from '../http/errors.js';

const REQUIRED_HEADERS = {
  'set name': 'title',
  'set number': 'set_number',
  retired: 'retired',
  'purchase price (cad)': 'purchase_price',
  'condition (new/used)': 'condition',
  'selling price (cad)': 'sold_price',
  'net profit (cad)': 'net_profit',
  notes: 'notes',
} as const;

export const WORKBOOK_LIMITS = {
  maxXmlMemberBytes: 20 * 1024 * 1024,
  maxUncompressedBytes: 100 * 1024 * 1024,
  maxArchiveMembers: 500,
  maxCompressionRatio: 1_000,
  maxColumns: 256,
};

export interface SpreadsheetBatch {
  records: SpreadsheetSale[];
  skippedRows: number;
}

type XmlNode = Record<string, unknown>;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: false,
  isArray: (name) => ['sheet', 'Relationship', 'si', 'r', 'row', 'c'].includes(name),
});

/** Read the MAIN sheet of the owner's .xlsx sales spreadsheet, with zip-bomb and XML-entity guards. */
export function readSalesSpreadsheet(file: Buffer): SpreadsheetBatch {
  if (file.byteLength > MAX_IMPORT_BYTES) {
    throw new BadRequestError('This spreadsheet is too large to import safely (50 MB maximum).');
  }
  const files = unzipWorkbook(file);
  const sharedStrings = files['xl/sharedStrings.xml']
    ? asArray(xml(files, 'xl/sharedStrings.xml').sst, 'si').map((item) => textOf(item).trim())
    : [];
  const sheetPath = findSheetPath(files, 'main');
  if (!sheetPath) throw new BadRequestError('No sheet named MAIN was found in this workbook.');

  const worksheet = xml(files, sheetPath).worksheet as XmlNode | undefined;
  const rows = asArray(worksheet?.sheetData, 'row');
  if (!rows.length) throw new BadRequestError('The MAIN sheet is empty.');
  if (rows.length > MAX_IMPORT_ROWS) {
    throw new BadRequestError('This spreadsheet has too many rows to import safely (100,000 maximum).');
  }

  const headerMap = new Map<string, number>();
  rowValues(rows[0] ?? {}, sharedStrings).forEach((value, index) => {
    const key = value.trim().toLowerCase();
    if (key && !headerMap.has(key)) headerMap.set(key, index);
  });
  if (Object.keys(REQUIRED_HEADERS).some((header) => !headerMap.has(header))) {
    throw new BadRequestError(
      `The MAIN sheet is missing columns. Expected: ${Object.keys(REQUIRED_HEADERS).join(', ')}`,
    );
  }

  const records: SpreadsheetSale[] = [];
  let skippedRows = 0;
  for (const row of rows.slice(1)) {
    const values = rowValues(row, sharedStrings);
    const value = (header: keyof typeof REQUIRED_HEADERS) => (values[headerMap.get(header) ?? -1] ?? '').trim();
    const title = cleanText(value('set name')).slice(0, 300);
    const setNumber = cleanText(value('set number')).slice(0, 40);
    if (!title || !setNumber) {
      skippedRows += 1;
      continue;
    }
    records.push({
      title,
      set_number: setNumber,
      retired: cleanText(value('retired')).slice(0, 120),
      purchase_price: Math.max(amount(value('purchase price (cad)')), 0),
      condition: condition(value('condition (new/used)')),
      sold_price: Math.max(amount(value('selling price (cad)')), 0),
      net_profit: amount(value('net profit (cad)')),
      notes: cleanText(value('notes')).slice(0, 5000),
    });
  }
  return { records, skippedRows };
}

function unzipWorkbook(file: Buffer): Record<string, Uint8Array> {
  let members = 0;
  let expanded = 0;
  const wanted = (name: string) =>
    name === 'xl/workbook.xml' ||
    name === 'xl/_rels/workbook.xml.rels' ||
    name === 'xl/sharedStrings.xml' ||
    /^xl\/worksheets\/[^/]+\.xml$/.test(name);
  try {
    return unzipSync(new Uint8Array(file), {
      filter(entry) {
        members += 1;
        expanded += entry.originalSize;
        if (members > WORKBOOK_LIMITS.maxArchiveMembers) {
          throw new BadRequestError('This spreadsheet contains too many files to import safely.');
        }
        if (expanded > WORKBOOK_LIMITS.maxUncompressedBytes) {
          throw new BadRequestError('This spreadsheet expands beyond the safe import limit.');
        }
        if (entry.originalSize > WORKBOOK_LIMITS.maxXmlMemberBytes && entry.name.toLowerCase().endsWith('.xml')) {
          throw new BadRequestError('This spreadsheet contains an XML part that is too large to import safely.');
        }
        if (
          entry.originalSize > 1_000_000 &&
          entry.originalSize / Math.max(entry.size, 1) > WORKBOOK_LIMITS.maxCompressionRatio
        ) {
          throw new BadRequestError('This spreadsheet has an unsafe compression ratio.');
        }
        return wanted(entry.name);
      },
    });
  } catch (error) {
    if (error instanceof BadRequestError) throw error;
    throw new BadRequestError('This is not a valid .xlsx spreadsheet.');
  }
}

export function parseWorkbookXml(content: Uint8Array): XmlNode {
  const text = new TextDecoder().decode(content);
  const lowered = text.toLowerCase();
  if (lowered.includes('<!doctype') || lowered.includes('<!entity')) {
    throw new BadRequestError('Spreadsheet XML declarations and entities are not allowed.');
  }
  try {
    return parser.parse(text, true) as XmlNode;
  } catch {
    throw new BadRequestError('This spreadsheet contains invalid XML.');
  }
}

function xml(files: Record<string, Uint8Array>, name: string): XmlNode {
  const content = files[name];
  if (!content) throw new BadRequestError('This spreadsheet is missing a required internal file.');
  return parseWorkbookXml(content);
}

function findSheetPath(files: Record<string, Uint8Array>, sheetName: string): string | null {
  const workbook = xml(files, 'xl/workbook.xml').workbook as XmlNode | undefined;
  const relationships = xml(files, 'xl/_rels/workbook.xml.rels').Relationships as XmlNode | undefined;
  const targets = new Map(
    asArray(relationships, 'Relationship').map((rel) => [String(rel['@_Id'] ?? ''), String(rel['@_Target'] ?? '')]),
  );
  for (const sheet of asArray(workbook?.sheets, 'sheet')) {
    if (
      String(sheet['@_name'] ?? '')
        .trim()
        .toLowerCase() !== sheetName
    )
      continue;
    const target = (targets.get(String(sheet['@_id'] ?? '')) ?? '').replaceAll('\\', '/').replace(/^\/+/, '');
    const normalized = path.posix.normalize(target.startsWith('xl/') ? target : `xl/${target}`);
    if (!normalized.startsWith('xl/worksheets/') || !files[normalized]) {
      throw new BadRequestError('The MAIN sheet points to an unsafe or missing internal file.');
    }
    return normalized;
  }
  return null;
}

function rowValues(row: XmlNode, sharedStrings: string[]): string[] {
  const values = new Map<number, string>();
  for (const cell of asArray(row, 'c')) {
    const column = columnIndex(String(cell['@_r'] ?? 'A1'));
    if (column >= WORKBOOK_LIMITS.maxColumns) {
      throw new BadRequestError('This spreadsheet has too many columns to import safely (256 maximum).');
    }
    values.set(column, cellValue(cell, sharedStrings));
  }
  if (!values.size) return [];
  return Array.from({ length: Math.max(...values.keys()) + 1 }, (_, index) => values.get(index) ?? '');
}

function cellValue(cell: XmlNode, sharedStrings: string[]): string {
  if (cell.is !== undefined) return textOf(cell.is).trim();
  const raw = textOf(cell.v).trim();
  if (cell['@_t'] === 's') return sharedStrings[Number.parseInt(raw, 10)] ?? raw;
  return raw;
}

/** Concatenate every <t> text in a node (handles rich-text runs). */
function textOf(node: unknown): string {
  if (node === undefined || node === null) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  const object = node as XmlNode;
  if ('#text' in object) return String(object['#text']);
  return [object.t, object.r].map(textOf).join('');
}

function asArray(parent: unknown, key: string): XmlNode[] {
  if (!parent || typeof parent !== 'object') return [];
  const value = (parent as XmlNode)[key];
  if (value === undefined) return [];
  return (Array.isArray(value) ? value : [value]).filter(
    (item): item is XmlNode => typeof item === 'object' && item !== null,
  );
}

function columnIndex(reference: string): number {
  let index = 0;
  for (const char of reference.replace(/[^A-Za-z]/g, '').toUpperCase()) {
    index = index * 26 + char.charCodeAt(0) - 64;
    if (index > WORKBOOK_LIMITS.maxColumns) break;
  }
  return Math.max(index - 1, 0);
}

function amount(value: string): number {
  const clean = value.replace(/[$,]/g, '').trim();
  if (!clean) return 0;
  const parsed = Number(clean);
  return Number.isFinite(parsed) ? Math.max(Math.min(parsed, 10_000_000), -10_000_000) : 0;
}

function condition(value: string): Condition {
  const normalized = value.trim().toLowerCase();
  if (normalized.includes('sealed')) return 'Sealed';
  if (normalized.includes('incomplete')) return 'Incomplete';
  if (normalized.includes('new')) return 'New';
  return 'Used';
}

function cleanText(value: string): string {
  return value
    .replace(/[\uFFFD\u00A0]/g, (char) => (char === '\u00A0' ? ' ' : ''))
    .replace(/\s+/g, ' ')
    .trim();
}
