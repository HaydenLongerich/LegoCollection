import { useRef, useState, type ChangeEvent } from 'react';
import {
  BUILT_FILTERS,
  COLLECTION_EXPORT_COLUMNS,
  COLLECTION_SORTS,
  CONDITIONS,
  MAX_IMPORT_BYTES,
  STATUSES,
  type BrickEconomyPreview,
  type CollectionExportColumn,
  type CollectionExportQuery,
  type SpreadsheetPreview,
} from '@brickledger/shared';
import { api, collectionExportUrl, salesExportUrl } from '../api/client';
import { useSystem } from '../api/hooks';
import { Checkbox, PageHeader, Select, TextInput } from '../components/ui';
import { useToast } from '../components/Toast';
import { BrickEconomyImportDialog, SpreadsheetImportDialog } from '../features/imports/ImportDialogs';

const ALL_COLUMNS = COLLECTION_EXPORT_COLUMNS.map((column) => column.key);

/** Upload a file for a server-side preview; the preview opens a review dialog. */
function useFileImport<T extends { records: unknown[] }>(preview: (file: File) => Promise<T>, emptyMessage: string) {
  const toast = useToast();
  const [result, setResult] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (file: File) => {
    if (file.size > MAX_IMPORT_BYTES) {
      toast.show('This file is too large to import safely (50 MB maximum).', 'error');
      return;
    }
    setBusy(true);
    try {
      const parsed = await preview(file);
      if (parsed.records.length) setResult(parsed);
      else toast.show(emptyMessage, 'error');
    } catch (error) {
      toast.show((error as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return { pick, busy, result, clear: () => setResult(null) };
}

function FileButton({
  label,
  fileLabel,
  accept,
  busy,
  variant,
  onFile,
}: {
  label: string;
  fileLabel: string;
  accept: string;
  busy: boolean;
  variant: 'primary' | 'ink';
  onFile: (file: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) onFile(file);
  };
  return (
    <>
      <button
        type="button"
        className={`button button--${variant}`}
        onClick={() => input.current?.click()}
        disabled={busy}
      >
        {busy ? 'Reading…' : label}
      </button>
      <input ref={input} type="file" accept={accept} hidden onChange={onChange} aria-label={fileLabel} />
    </>
  );
}

export function ExportsPage() {
  const system = useSystem();
  const [filters, setFilters] = useState<Omit<CollectionExportQuery, 'columns'>>({
    query: '',
    status: 'All',
    condition: 'All',
    built: 'All',
    sort: 'Status then A-Z',
  });
  const [columns, setColumns] = useState<CollectionExportColumn[]>(ALL_COLUMNS);
  const brickEconomy = useFileImport<BrickEconomyPreview>(
    api.previewBrickEconomy,
    'No valid set records were found in that file.',
  );
  const spreadsheet = useFileImport<SpreadsheetPreview>(
    api.previewSpreadsheet,
    'No valid sold set records were found in the MAIN sheet.',
  );
  const setFilter = <K extends keyof typeof filters>(key: K, value: (typeof filters)[K]) =>
    setFilters((current) => ({ ...current, [key]: value }));
  const toggleColumn = (key: CollectionExportColumn, on: boolean) =>
    setColumns((current) =>
      on
        ? ALL_COLUMNS.filter((column) => column === key || current.includes(column))
        : current.filter((column) => column !== key),
    );

  return (
    <>
      <PageHeader
        eyebrow="Your local archive"
        title="Exports, all in one place."
        copy="Create clean records for accounting, insurance, or a fresh spreadsheet."
      />

      <div className="export-panels">
        <section className="card export-panel">
          <h2>Collection catalogue</h2>
          <p className="muted">Export set records using the settings below.</p>
          <div className="settings">
            <label className="eyebrow" htmlFor="export-search">
              Search
            </label>
            <TextInput id="export-search" value={filters.query} onChange={(value) => setFilter('query', value)} />
            <label className="eyebrow" htmlFor="export-status">
              Status
            </label>
            <Select
              id="export-status"
              value={filters.status}
              onChange={(value) => setFilter('status', value)}
              options={['All', ...STATUSES] as const}
            />
            <label className="eyebrow" htmlFor="export-condition">
              Condition
            </label>
            <Select
              id="export-condition"
              value={filters.condition}
              onChange={(value) => setFilter('condition', value)}
              options={['All', ...CONDITIONS] as const}
            />
            <label className="eyebrow" htmlFor="export-built">
              Built
            </label>
            <Select
              id="export-built"
              value={filters.built}
              onChange={(value) => setFilter('built', value)}
              options={BUILT_FILTERS}
            />
            <label className="eyebrow" htmlFor="export-sort">
              Sort
            </label>
            <Select
              id="export-sort"
              value={filters.sort}
              onChange={(value) => setFilter('sort', value)}
              options={COLLECTION_SORTS}
            />
          </div>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="eyebrow">Include columns</legend>
            <div className="columns-grid">
              {COLLECTION_EXPORT_COLUMNS.map((column) => (
                <Checkbox
                  key={column.key}
                  label={column.short}
                  checked={columns.includes(column.key)}
                  onChange={(on) => toggleColumn(column.key, on)}
                />
              ))}
            </div>
          </fieldset>
          <div className="actions" style={{ marginBottom: 18 }}>
            <button type="button" className="button button--soft button--small" onClick={() => setColumns(ALL_COLUMNS)}>
              Select all
            </button>
            <button
              type="button"
              className="button button--soft button--small"
              onClick={() =>
                setColumns((current) => current.filter((key) => key !== 'purchase_price' && key !== 'estimated_value'))
              }
            >
              Hide prices
            </button>
          </div>
          {columns.length ? (
            <a className="button button--ink" href={collectionExportUrl({ ...filters, columns })} download>
              Export collection CSV
            </a>
          ) : (
            <span className="form-error">Select at least one column to include in the export.</span>
          )}
        </section>

        <section className="card export-panel export-panel--sales">
          <h2>Sales ledger</h2>
          <p className="muted" style={{ marginBottom: 20 }}>
            Every sale with fees, postage, platform, and net proceeds.
          </p>
          <a className="button button--ink" href={salesExportUrl} download>
            Export sales CSV
          </a>
        </section>
      </div>

      <section className="card importer importer--dark">
        <div>
          <h2>BRING IN YOUR BRICKECONOMY COLLECTION</h2>
          <p className="muted">Preview your Sets export, then choose Keeping or For sale before importing.</p>
        </div>
        <FileButton
          label="Import BrickEconomy CSV"
          fileLabel="BrickEconomy CSV file"
          accept=".csv,text/csv"
          variant="primary"
          busy={brickEconomy.busy}
          onFile={brickEconomy.pick}
        />
      </section>

      <section className="card importer">
        <div>
          <h2>IMPORT YOUR SOLD SET SPREADSHEET</h2>
          <p>
            Reads the MAIN sheet with set name, set number, purchase price, selling price, net profit, condition, and
            notes.
          </p>
        </div>
        <FileButton
          label="Import Excel sales"
          fileLabel="Excel sales spreadsheet"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          variant="ink"
          busy={spreadsheet.busy}
          onFile={spreadsheet.pick}
        />
      </section>

      <section className="card panel">
        <div className="eyebrow">Local database</div>
        <p style={{ margin: '6px 0', fontWeight: 700, fontSize: 16 }}>
          BrickLedger stores your records in one portable SQLite file.
        </p>
        <p className="mono" style={{ margin: 0 }}>
          {system.data?.databasePath ?? '…'}
        </p>
      </section>

      {brickEconomy.result ? (
        <BrickEconomyImportDialog preview={brickEconomy.result} onClose={brickEconomy.clear} />
      ) : null}
      {spreadsheet.result ? <SpreadsheetImportDialog preview={spreadsheet.result} onClose={spreadsheet.clear} /> : null}
    </>
  );
}
