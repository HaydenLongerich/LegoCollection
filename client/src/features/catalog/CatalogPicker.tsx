import { useDeferredValue, useState } from 'react';
import type { CatalogSet } from '@brickledger/shared';
import { useCatalogSearch, useCatalogThemes } from '../../api/hooks';
import { DataTable } from '../../components/DataTable';
import { Modal } from '../../components/Modal';
import { Button, LabelledSelect, SearchInput } from '../../components/ui';

/** Search and choose from the bundled offline set catalogue. */
export function CatalogPicker({ onPick, onClose }: { onPick: (record: CatalogSet) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [theme, setTheme] = useState('All themes');
  const [selected, setSelected] = useState<string | null>(null);
  const deferredQuery = useDeferredValue(query);
  const themes = useCatalogThemes();
  const results = useCatalogSearch(deferredQuery, theme);
  const rows = results.data ?? [];

  const choose = (record = rows.find((row) => row.set_number === selected)) => {
    if (!record) return;
    onPick(record);
    onClose();
  };

  return (
    <Modal
      eyebrow="Offline set catalogue"
      title="Choose a set from the catalogue."
      onClose={onClose}
      wide
      footer={
        <>
          <span className="dialog__foot-note">Showing up to 250 results. Search by set number, name, or theme.</span>
          <Button onClick={() => choose()} disabled={!selected}>
            Use selected set
          </Button>
          <Button variant="soft" onClick={onClose}>
            Cancel
          </Button>
        </>
      }
    >
      <div className="toolbar">
        <SearchInput label="Search the catalogue" value={query} onChange={setQuery} />
        <LabelledSelect
          label="Theme"
          value={theme}
          onChange={setTheme}
          options={['All themes', ...(themes.data ?? [])]}
        />
        <span className="toolbar__count">
          {results.isFetching ? 'Searching…' : `${rows.length} match${rows.length === 1 ? '' : 'es'}`}
        </span>
      </div>
      <DataTable
        label="Catalogue results"
        rows={rows}
        maxHeight="50vh"
        getKey={(row) => row.set_number}
        selectedKey={selected}
        onSelect={setSelected}
        onActivate={(row) => choose(row)}
        emptyMessage={results.isLoading ? 'Loading the catalogue…' : 'No sets match this search.'}
        columns={[
          { key: 'set', header: 'SET #', render: (row) => row.set_number },
          { key: 'name', header: 'SET NAME', render: (row) => row.name },
          { key: 'theme', header: 'THEME', render: (row) => row.theme || '-' },
          { key: 'year', header: 'YEAR', numeric: true, render: (row) => row.year ?? '-' },
          { key: 'parts', header: 'PARTS', numeric: true, render: (row) => row.parts || '-' },
        ]}
      />
    </Modal>
  );
}
