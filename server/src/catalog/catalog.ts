import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { parse } from 'csv-parse/sync';
import { compareText, type CatalogSet } from '@brickledger/shared';
import { normaliseTheme } from './themes.js';

type CsvRow = Record<string, string | undefined>;

/** Offline, read-only index of the bundled Rebrickable set catalogue. */
export class Catalog {
  private records: CatalogSet[] = [];
  private index = new Map<string, CatalogSet>();
  private themeNames: string[] = [];

  private constructor(readonly available: boolean) {}

  static load(directory: string): Catalog {
    const setsFile = path.join(directory, 'sets.csv.gz');
    const themesFile = path.join(directory, 'themes.csv.gz');
    if (!fs.existsSync(setsFile) || !fs.existsSync(themesFile)) return new Catalog(false);
    const catalog = new Catalog(true);
    const themes = new Map(readGzipCsv(themesFile).map((row) => [row.id ?? '', row.name ?? '']));
    catalog.setRecords(
      readGzipCsv(setsFile).map((row) => ({
        set_number: (row.set_num ?? '').trim(),
        name: (row.name ?? '').trim(),
        year: toInteger(row.year),
        theme: normaliseTheme(themes.get(row.theme_id ?? '') ?? ''),
        parts: Math.max(toInteger(row.num_parts) ?? 0, 0),
        image_url: (row.img_url ?? '').trim(),
      })),
    );
    return catalog;
  }

  /** Build a catalogue from in-memory records (used by tests). */
  static fromRecords(records: CatalogSet[]): Catalog {
    const catalog = new Catalog(true);
    catalog.setRecords(records);
    return catalog;
  }

  get size(): number {
    return this.records.length;
  }

  /** Accepts `10316-1` or `10316` (assumes the `-1` variant). */
  lookup(setNumber: string): CatalogSet | undefined {
    let clean = setNumber.trim().toUpperCase();
    if (clean && !clean.includes('-')) clean = `${clean}-1`;
    return this.index.get(clean);
  }

  search(query = '', theme = 'All themes', limit = 250): CatalogSet[] {
    const needle = query.trim().toLowerCase();
    const results: CatalogSet[] = [];
    for (const record of this.records) {
      if (theme !== 'All themes' && record.theme !== theme) continue;
      if (
        needle &&
        !record.set_number.toLowerCase().includes(needle) &&
        !record.name.toLowerCase().includes(needle) &&
        !record.theme.toLowerCase().includes(needle)
      ) {
        continue;
      }
      results.push(record);
      if (results.length >= limit) break;
    }
    return results;
  }

  byTheme(theme: string): CatalogSet[] {
    return this.records.filter((record) => record.theme === theme);
  }

  themes(): string[] {
    return this.themeNames;
  }

  private setRecords(records: CatalogSet[]): void {
    this.records = records
      .filter((record) => record.set_number)
      .sort((a, b) => compareText(a.name, b.name) || compareText(a.set_number, b.set_number));
    this.index = new Map(this.records.map((record) => [record.set_number.toUpperCase(), record]));
    this.themeNames = [...new Set(this.records.map((record) => record.theme).filter(Boolean))].sort(compareText);
  }
}

function readGzipCsv(file: string): CsvRow[] {
  const text = gunzipSync(fs.readFileSync(file)).toString('utf8');
  return parse(text, { columns: true, bom: true, skip_empty_lines: true, relax_column_count: true }) as CsvRow[];
}

function toInteger(value: string | undefined): number | null {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : null;
}
