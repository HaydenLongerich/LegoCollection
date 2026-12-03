import { useState } from 'react';
import { useNavigate } from 'react-router';
import { money, plural, shortMoney, type ActivityEvent, type Sale } from '@brickledger/shared';
import { useDashboard } from '../api/hooks';
import { DataTable } from '../components/DataTable';
import { Button, ErrorState, Loading, PageHeader } from '../components/ui';
import { SaleDialog } from '../features/sales/SaleDialogs';
import { SetDialog } from '../features/sets/SetDialog';

function Metric({ label, value, note, color }: { label: string; value: string; note: string; color: string }) {
  return (
    <div className="metric">
      <div className="metric__edge" style={{ background: color }} />
      <div className="metric__body">
        <div className="eyebrow">{label}</div>
        <div className="metric__value">{value}</div>
        <div className="metric__note">{note}</div>
      </div>
    </div>
  );
}

const saleLabel = (sale: Sale) => (sale.title ? `${sale.set_number} - ${sale.title}` : 'Standalone sale');

function activityDetails(event: ActivityEvent): string {
  const parts =
    event.kind === 'sale'
      ? [event.context, 'Sold', event.theme]
      : [
          event.status,
          event.condition,
          event.built ? 'Built' : 'Not built',
          event.theme,
          event.quantity > 1 ? `Qty ${event.quantity}` : '',
        ];
  return parts.filter(Boolean).join(' · ');
}

export function OverviewPage() {
  const dashboard = useDashboard();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'sales' | 'movement'>('sales');
  const [dialog, setDialog] = useState<'set' | 'sale' | null>(null);

  const header = (
    <PageHeader
      eyebrow="Your bricks, in focus"
      title="A clearer view of the collection."
      copy="What you own, what you paid, and what is ready to move."
    >
      <div className="actions">
        <Button onClick={() => setDialog('set')}>+ Add a set</Button>
        <Button variant="ink" onClick={() => setDialog('sale')}>
          Record sale
        </Button>
      </div>
    </PageHeader>
  );

  const dialogs = (
    <>
      {dialog === 'set' ? <SetDialog onClose={() => setDialog(null)} /> : null}
      {dialog === 'sale' ? <SaleDialog onClose={() => setDialog(null)} /> : null}
    </>
  );

  if (dashboard.isPending || dashboard.error) {
    return (
      <>
        {header}
        {dashboard.error ? <ErrorState error={dashboard.error} /> : <Loading />}
        {dialogs}
      </>
    );
  }

  const { metrics, recentSales, activity } = dashboard.data;
  const gain = metrics.value - metrics.paid;
  const margin = metrics.paid ? (gain / metrics.paid) * 100 : 0;

  return (
    <>
      {header}
      <section className="metrics" aria-label="Collection metrics">
        <Metric
          label="Collection paid"
          color="var(--accent)"
          value={shortMoney(metrics.paid)}
          note={`Across ${plural(metrics.piecesets, 'set')} on hand · est. value ${shortMoney(metrics.value)}`}
        />
        <Metric
          label="Potential gain"
          color="var(--sage)"
          value={shortMoney(gain)}
          note={`${margin >= 0 ? '+' : ''}${margin.toFixed(1)}% against your cost`}
        />
        <Metric
          label="Ready to sell"
          color="var(--blue)"
          value={shortMoney(metrics.listed_paid)}
          note={`Sets marked for sale · est. value ${shortMoney(metrics.listed)}`}
        />
        <Metric
          label="Sales net"
          color="var(--lavender)"
          value={shortMoney(metrics.net_sales)}
          note={`From ${plural(metrics.sales_count, 'recorded sale')}`}
        />
      </section>

      <div className="split">
        <section className="card panel">
          <div className="panel__head">
            <h2 className="panel__title">COLLECTION COMPOSITION</h2>
            <span className="muted">{metrics.items} catalogue entries</span>
          </div>
          {(
            [
              ['Paid so far', metrics.paid, 'var(--accent)', 'What went into the collection'],
              ['Estimated now', metrics.value, 'var(--sage)', 'Your current working value'],
              ['Unrealized gain', gain, 'var(--accent)', 'Before marketplace costs'],
            ] as const
          ).map(([label, value, color, note]) => (
            <div key={label} className="composition-row">
              <div className="composition-row__bar" style={{ background: color }} />
              <div className="composition-row__text">
                <strong>{label}</strong>
                <small>{note}</small>
              </div>
              <div className="composition-row__value">{money(value)}</div>
            </div>
          ))}
        </section>

        <section className="card panel" style={{ padding: 12 }}>
          <div className="tabs" role="tablist">
            <button
              type="button"
              role="tab"
              className="tab"
              aria-selected={tab === 'sales'}
              onClick={() => setTab('sales')}
            >
              Recent sales
            </button>
            <button
              type="button"
              role="tab"
              className="tab"
              aria-selected={tab === 'movement'}
              onClick={() => setTab('movement')}
            >
              Recent movement
            </button>
          </div>
          {tab === 'sales' ? (
            <>
              <p className="muted" style={{ margin: '4px 8px 10px' }}>
                {recentSales.length ? 'Latest 10 sales - newest sale date first' : 'No sales recorded yet.'}
              </p>
              <DataTable
                label="Recent sales"
                rows={recentSales}
                getKey={(sale) => sale.id}
                onActivate={(sale) => navigate(`/sales?select=${sale.id}`)}
                maxHeight="360px"
                columns={[
                  { key: 'date', header: 'SOLD', render: (sale) => sale.sold_on },
                  { key: 'set', header: 'SET', clip: true, render: saleLabel },
                  { key: 'sold', header: 'SOLD FOR', numeric: true, render: (sale) => money(sale.sold_price) },
                  { key: 'profit', header: 'PROFIT', numeric: true, render: (sale) => money(sale.net) },
                ]}
              />
              <div className="table-footer">
                <span />
                <Button variant="soft" onClick={() => navigate('/sales')}>
                  View all sales
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="muted" style={{ margin: '4px 8px 10px' }}>
                {activity.length
                  ? `All ${activity.length.toLocaleString()} movements · newest first · double-click to open`
                  : 'No movement yet. Add your first set to begin.'}
              </p>
              <DataTable
                label="Recent movement"
                rows={activity}
                getKey={(event) => `${event.kind}:${event.id}`}
                onActivate={(event) =>
                  navigate(event.kind === 'sale' ? `/sales?select=${event.id}` : `/sets?select=${event.id}`)
                }
                maxHeight="420px"
                columns={[
                  { key: 'when', header: 'WHEN', render: (event) => event.happened_at },
                  { key: 'move', header: 'MOVE', render: (event) => (event.kind === 'sale' ? 'SALE' : 'ADD') },
                  {
                    key: 'set',
                    header: 'SET',
                    clip: true,
                    render: (event) => (event.set_number ? `${event.set_number} · ${event.title}` : event.title),
                  },
                  { key: 'details', header: 'DETAILS', clip: true, render: activityDetails },
                  { key: 'amount', header: 'PURCHASE / SOLD', numeric: true, render: (event) => money(event.amount) },
                  { key: 'value', header: 'VALUE / NET', numeric: true, render: (event) => money(event.value) },
                ]}
              />
            </>
          )}
        </section>
      </div>
      {dialogs}
    </>
  );
}
