import { useDeferredValue, useState } from 'react';
import {
  ACCESSORY_KINDS,
  ACCESSORY_SORTS,
  type Accessory,
  type AccessoryKind,
  type AccessorySort,
} from '@brickledger/shared';
import { accessoriesExportUrl, api } from '../api/client';
import { useAccessories, useLedgerMutation } from '../api/hooks';
import { DataTable } from '../components/DataTable';
import { ConfirmDialog } from '../components/Modal';
import { Button, ErrorState, PageHeader, SearchInput, Select } from '../components/ui';
import { AccessoryDialog } from '../features/accessories/AccessoryDialog';

const LABELS: Record<AccessoryKind, string> = { Box: 'Boxes', Instructions: 'Instructions' };
type Dialog = { type: 'add' } | { type: 'edit'; item: Accessory } | { type: 'delete'; item: Accessory };

export function AccessoriesPage() {
  const [kind, setKind] = useState<AccessoryKind>('Box');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<AccessorySort>('Alphabetical A-Z');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const deferredQuery = useDeferredValue(query);
  const accessories = useAccessories({ kind, query: deferredQuery, sort });
  const rows = accessories.data ?? [];
  const selected = rows.find((item) => item.id === selectedId);
  const remove = useLedgerMutation((id: number) => api.deleteAccessory(id), { success: () => 'Record deleted.' });

  return (
    <>
      <PageHeader
        eyebrow="Physical archive"
        title="Boxes & instructions"
        copy="Keep both accessory inventories together, then switch views without leaving the page."
      >
        <Button onClick={() => setDialog({ type: 'add' })}>
          {kind === 'Box' ? '+ Add box' : '+ Add instructions'}
        </Button>
      </PageHeader>

      <div className="segmented" role="tablist" aria-label="Inventory">
        {ACCESSORY_KINDS.map((option) => (
          <button
            key={option}
            type="button"
            role="tab"
            className="tab"
            aria-selected={kind === option}
            onClick={() => {
              setKind(option);
              setSelectedId(null);
            }}
          >
            {LABELS[option]}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <SearchInput
          label={`Search ${LABELS[kind].toLowerCase()}`}
          value={query}
          onChange={setQuery}
          className="toolbar__grow"
        />
        <Select aria-label="Sort" value={sort} onChange={setSort} options={ACCESSORY_SORTS} style={{ width: 190 }} />
        <span className="toolbar__count">
          {rows.length} record{rows.length === 1 ? '' : 's'}
        </span>
      </div>

      {accessories.error ? (
        <ErrorState error={accessories.error} />
      ) : (
        <DataTable
          label={LABELS[kind]}
          rows={rows}
          getKey={(item) => item.id}
          selectedKey={selectedId}
          onSelect={setSelectedId}
          onActivate={(item) => setDialog({ type: 'edit', item })}
          rowClassName={(item) => (item.condition === 'Complete' ? 'is-complete' : '')}
          emptyMessage={accessories.isPending ? 'Loading…' : `No ${LABELS[kind].toLowerCase()} recorded yet.`}
          maxHeight="calc(100vh - 380px)"
          columns={[
            { key: 'number', header: 'SET #', render: (item) => item.set_number },
            { key: 'title', header: 'SET NAME', clip: true, render: (item) => item.title },
            { key: 'theme', header: 'THEME', render: (item) => item.theme },
            { key: 'condition', header: 'CONDITION', render: (item) => item.condition },
            { key: 'location', header: 'STORAGE LOCATION', render: (item) => item.location },
            { key: 'notes', header: 'NOTES', clip: true, render: (item) => item.notes.split(/\s+/).join(' ') },
          ]}
        />
      )}

      <div className="table-footer">
        <div className="actions">
          <Button
            variant="soft"
            disabled={!selected}
            onClick={() => selected && setDialog({ type: 'edit', item: selected })}
          >
            Edit
          </Button>
          <Button
            variant="danger"
            disabled={!selected}
            onClick={() => selected && setDialog({ type: 'delete', item: selected })}
          >
            Delete
          </Button>
        </div>
        <a className="button button--ink" href={accessoriesExportUrl({ kind, query, sort })} download>
          Export CSV
        </a>
      </div>

      {dialog?.type === 'add' ? <AccessoryDialog kind={kind} onClose={() => setDialog(null)} /> : null}
      {dialog?.type === 'edit' ? (
        <AccessoryDialog kind={kind} existing={dialog.item} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.type === 'delete' ? (
        <ConfirmDialog
          title="Delete record"
          message={`Delete ${kind.toLowerCase()} for ${dialog.item.set_number} - ${dialog.item.title}?`}
          confirmLabel="Delete"
          danger
          busy={remove.isPending}
          onConfirm={() => remove.mutate(dialog.item.id, { onSuccess: () => setDialog(null) })}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </>
  );
}
