import { useDeferredValue, useState } from 'react';
import { useSearchParams } from 'react-router';
import { STATUSES, count, money, shortMoney, type CollectionSet } from '@brickledger/shared';
import { api } from '../api/client';
import { useLedgerMutation, useSets, useSetsSummary } from '../api/hooks';
import { DataTable } from '../components/DataTable';
import { ConfirmDialog } from '../components/Modal';
import { Button, ErrorState, PageHeader, SearchInput, Select } from '../components/ui';
import { SaleDialog } from '../features/sales/SaleDialogs';
import { SetDialog } from '../features/sets/SetDialog';

type StatusFilter = 'All' | (typeof STATUSES)[number];
type Dialog =
  | { type: 'add' }
  | { type: 'edit'; id: number }
  | { type: 'sell'; id: number }
  | { type: 'delete'; set: CollectionSet };

const SECTIONS = [
  { status: 'Keeping', detail: 'Sets staying in your collection', className: 'section-button--keeping' },
  { status: 'For sale', detail: 'Sets ready to move on', className: 'section-button--sale' },
] as const;

export function AllSetsPage() {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('All');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const selectedId = Number(params.get('select')) || null;
  const select = (id: number) => setParams({ select: String(id) }, { replace: true });

  const deferredQuery = useDeferredValue(query);
  const sets = useSets({ query: deferredQuery, status });
  const summary = useSetsSummary();
  const rows = sets.data ?? [];
  const selected = rows.find((set) => set.id === selectedId);

  const remove = useLedgerMutation((id: number) => api.deleteSet(id), {
    success: () => 'Set removed. Sales history was kept.',
  });

  return (
    <>
      <PageHeader
        eyebrow="The complete ledger"
        title="Every set, one clear view."
        copy="Search, filter, edit, and value every set from a single workspace."
      >
        <div className="actions">
          <Button onClick={() => setDialog({ type: 'add' })}>+ Add a set</Button>
          <Button
            variant="soft"
            disabled={!selected}
            onClick={() => selected && setDialog({ type: 'edit', id: selected.id })}
          >
            Edit
          </Button>
          <Button
            variant="ink"
            disabled={!selected || selected.status === 'Sold'}
            onClick={() => selected && setDialog({ type: 'sell', id: selected.id })}
          >
            Mark sold
          </Button>
          <Button
            variant="danger"
            disabled={!selected}
            onClick={() => selected && setDialog({ type: 'delete', set: selected })}
          >
            Delete
          </Button>
        </div>
        {summary.data ? (
          <div className="header-totals">
            <span>
              {count(summary.data.owned.count)} SETS · {count(summary.data.owned.pieces)} PIECES
            </span>
            <span className="header-totals__money">
              PAID {money(summary.data.owned.paid)} · WORTH {money(summary.data.owned.worth)}
            </span>
          </div>
        ) : null}
      </PageHeader>

      <div className="sections">
        {SECTIONS.map((section) => {
          const totals = summary.data?.sections[section.status];
          return (
            <button
              key={section.status}
              type="button"
              className={`section-button ${section.className}`}
              aria-pressed={status === section.status}
              onClick={() => setStatus(status === section.status ? 'All' : section.status)}
            >
              <span className="section-button__title">{section.status.toUpperCase()}</span>
              <span>
                {totals
                  ? `${totals.count} set${totals.count === 1 ? '' : 's'} - Paid ${shortMoney(totals.paid)} · Worth ${shortMoney(totals.worth)}`
                  : '…'}
              </span>
              <span className="section-button__detail">{section.detail}</span>
            </button>
          );
        })}
      </div>

      <div className="toolbar">
        <SearchInput label="Search sets" value={query} onChange={setQuery} />
        <Select
          aria-label="Status"
          value={status}
          onChange={setStatus}
          options={['All', ...STATUSES] as const}
          style={{ width: 150 }}
        />
        <span className="toolbar__count">
          {rows.length} set record{rows.length === 1 ? '' : 's'}
        </span>
      </div>

      {sets.error ? (
        <ErrorState error={sets.error} />
      ) : (
        <DataTable
          label="All sets"
          rows={rows}
          getKey={(set) => set.id}
          selectedKey={selectedId}
          onSelect={select}
          onActivate={(set) => setDialog({ type: 'edit', id: set.id })}
          rowClassName={(set) =>
            [set.condition === 'Collection' && 'is-complete', set.status === 'Sold' && 'is-muted']
              .filter(Boolean)
              .join(' ')
          }
          emptyMessage={sets.isPending ? 'Loading…' : 'No sets match. Add your first set to begin.'}
          columns={[
            { key: 'number', header: 'SET #', render: (set) => set.set_number },
            { key: 'title', header: 'SET NAME', clip: true, render: (set) => set.title },
            { key: 'theme', header: 'THEME', render: (set) => set.theme || '-' },
            { key: 'condition', header: 'CONDITION', render: (set) => set.condition },
            { key: 'paid', header: 'PAID', numeric: true, render: (set) => money(set.purchase_price) },
            { key: 'value', header: 'EST. VALUE', numeric: true, render: (set) => money(set.estimated_value) },
            { key: 'status', header: 'STATUS', render: (set) => set.status },
            { key: 'notes', header: 'NOTES', clip: true, render: (set) => set.notes.split(/\s+/).join(' ') },
            { key: 'built', header: 'BUILT', render: (set) => (set.built ? 'Built' : '') },
            { key: 'disassembled', header: 'DISASSEMBLED', render: (set) => (set.disassembled ? 'Disassembled' : '') },
          ]}
        />
      )}

      {dialog?.type === 'add' ? <SetDialog onClose={() => setDialog(null)} /> : null}
      {dialog?.type === 'edit' ? <SetDialog setId={dialog.id} onClose={() => setDialog(null)} /> : null}
      {dialog?.type === 'sell' ? <SaleDialog collectionId={dialog.id} onClose={() => setDialog(null)} /> : null}
      {dialog?.type === 'delete' ? (
        <ConfirmDialog
          title="Remove set"
          message={`Remove ${dialog.set.set_number} - ${dialog.set.title} from your catalogue?\n\nSales history will be retained.`}
          confirmLabel="Remove set"
          danger
          busy={remove.isPending}
          onConfirm={() => remove.mutate(dialog.set.id, { onSuccess: () => setDialog(null) })}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </>
  );
}
