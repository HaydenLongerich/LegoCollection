import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { money, type Sale } from '@brickledger/shared';
import { api } from '../api/client';
import { useLedgerMutation, useSales } from '../api/hooks';
import { DataTable } from '../components/DataTable';
import { ConfirmDialog } from '../components/Modal';
import { Button, ErrorState, PageHeader, SearchInput } from '../components/ui';
import { EditSaleDialog, SaleDialog } from '../features/sales/SaleDialogs';

type Dialog = { type: 'add' } | { type: 'edit'; sale: Sale } | { type: 'delete'; sale: Sale };

const saleLabel = (sale: Sale) => (sale.title ? `${sale.set_number} - ${sale.title}` : 'Standalone sale');

export function SalesPage() {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const sales = useSales();
  const selectedId = Number(params.get('select')) || null;
  const select = (id: number) => setParams({ select: String(id) }, { replace: true });

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const all = sales.data ?? [];
    if (!needle) return all;
    return all.filter((sale) =>
      [sale.sold_on, sale.set_number, sale.title, sale.platform, sale.buyer, sale.notes, money(sale.sold_price)].some(
        (value) =>
          String(value ?? '')
            .toLowerCase()
            .includes(needle),
      ),
    );
  }, [sales.data, query]);
  const gross = rows.reduce((sum, sale) => sum + sale.sold_price, 0);
  const net = rows.reduce((sum, sale) => sum + sale.net, 0);
  const selected = rows.find((sale) => sale.id === selectedId);
  const remove = useLedgerMutation((id: number) => api.deleteSale(id), { success: () => 'Sale deleted.' });

  return (
    <>
      <PageHeader
        eyebrow="The selling desk"
        title="Turn value into momentum."
        copy="Record the full cost of each sale, so the number you keep is always the one you see."
      >
        <div className="actions">
          <Button onClick={() => setDialog({ type: 'add' })}>+ Record a sale</Button>
          <Button
            variant="soft"
            disabled={!selected}
            onClick={() => selected && setDialog({ type: 'edit', sale: selected })}
          >
            Edit sale
          </Button>
          <Button
            variant="danger"
            disabled={!selected}
            onClick={() => selected && setDialog({ type: 'delete', sale: selected })}
          >
            Delete sale
          </Button>
        </div>
      </PageHeader>

      <div className="strip">
        <span className="strip__stat">{money(net)} net proceeds</span>
        <span className="strip__note">
          {rows.length} sale{rows.length === 1 ? '' : 's'} - {money(gross)} gross revenue
        </span>
      </div>

      <div className="toolbar">
        <SearchInput label="Search sales" value={query} onChange={setQuery} />
      </div>

      {sales.error ? (
        <ErrorState error={sales.error} />
      ) : (
        <DataTable
          label="Sales"
          rows={rows}
          getKey={(sale) => sale.id}
          selectedKey={selectedId}
          onSelect={select}
          onActivate={(sale) => setDialog({ type: 'edit', sale })}
          emptyMessage={sales.isPending ? 'Loading…' : 'No sales recorded yet.'}
          maxHeight="calc(100vh - 360px)"
          columns={[
            { key: 'sold', header: 'SOLD', render: (sale) => sale.sold_on },
            { key: 'set', header: 'SET', clip: true, render: saleLabel },
            { key: 'platform', header: 'PLATFORM', render: (sale) => sale.platform },
            { key: 'price', header: 'SOLD FOR', numeric: true, render: (sale) => money(sale.sold_price) },
            { key: 'cost', header: 'COST', numeric: true, render: (sale) => money(sale.costs) },
            { key: 'net', header: 'YOU KEPT', numeric: true, render: (sale) => money(sale.net) },
          ]}
        />
      )}

      {dialog?.type === 'add' ? <SaleDialog onClose={() => setDialog(null)} /> : null}
      {dialog?.type === 'edit' ? <EditSaleDialog sale={dialog.sale} onClose={() => setDialog(null)} /> : null}
      {dialog?.type === 'delete' ? (
        <ConfirmDialog
          title="Delete sale"
          message={`Delete this sale?\n\n${saleLabel(dialog.sale)}\n${money(dialog.sale.sold_price)}`}
          confirmLabel="Delete sale"
          danger
          busy={remove.isPending}
          onConfirm={() => remove.mutate(dialog.sale.id, { onSuccess: () => setDialog(null) })}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </>
  );
}
