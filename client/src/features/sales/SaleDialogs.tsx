import { useState } from 'react';
import { SALE_PLATFORMS, money, parseAmount, todayIso, type CatalogSet, type Sale } from '@brickledger/shared';
import { api } from '../../api/client';
import { useAvailableToSell, useLedgerMutation } from '../../api/hooks';
import { Modal } from '../../components/Modal';
import { Button, Field, Select, TextInput } from '../../components/ui';
import { CatalogPicker } from '../catalog/CatalogPicker';

const STANDALONE = 'standalone';

function Profit({ soldPrice, itemCost }: { soldPrice: string; itemCost: string }) {
  const profit = parseAmount(soldPrice) - parseAmount(itemCost);
  const valid = Number.isFinite(profit);
  return (
    <div className={`profit${!valid || profit < 0 ? ' profit--negative' : ''}`} aria-live="polite">
      <span className="eyebrow" style={{ color: 'inherit' }}>
        Profit
      </span>
      <strong>{valid ? money(profit) : '-'}</strong>
    </div>
  );
}

function validate(soldPrice: string, itemCost: string, soldOn: string): string | null {
  const sold = parseAmount(soldPrice);
  const cost = parseAmount(itemCost);
  if (Number.isNaN(sold) || Number.isNaN(cost)) return 'Sold for and item cost must be valid amounts.';
  if (sold < 0 || cost < 0) return 'Sale amounts cannot be negative.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(soldOn)) return 'Choose the date it sold.';
  return null;
}

/** Record a sale for an owned set, a catalogue set, or no set at all. */
export function SaleDialog({ collectionId = null, onClose }: { collectionId?: number | null; onClose: () => void }) {
  const available = useAvailableToSell();
  const sets = available.data ?? [];
  const [selection, setSelection] = useState<string>(collectionId ? String(collectionId) : STANDALONE);
  const [catalogSet, setCatalogSet] = useState<CatalogSet | null>(null);
  const [platform, setPlatform] = useState<string>(SALE_PLATFORMS[0]);
  const [soldPrice, setSoldPrice] = useState('0');
  const [itemCost, setItemCost] = useState<string | null>(null);
  const [soldOn, setSoldOn] = useState(todayIso());
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedSet = sets.find((set) => String(set.id) === selection);
  // Item cost defaults to what you paid for the chosen set until you type your own.
  const cost = itemCost ?? (selectedSet ? selectedSet.purchase_price.toFixed(2) : '0');

  const save = useLedgerMutation(api.createSale, { success: () => 'Sale recorded.' });

  const options = [
    { value: STANDALONE, label: 'Standalone sale (no set selected)' },
    ...(catalogSet
      ? [
          {
            value: `catalog:${catalogSet.set_number}`,
            label: `${catalogSet.set_number} - ${catalogSet.name} (from catalogue)`,
          },
        ]
      : []),
    ...sets.map((set) => ({ value: String(set.id), label: `${set.set_number} - ${set.title}` })),
  ];

  const submit = () => {
    const problem = validate(soldPrice, cost, soldOn);
    if (problem) return setError(problem);
    setError(null);
    save.mutate(
      {
        collection_id: selectedSet?.id ?? null,
        catalog_set_number: selection.startsWith('catalog:') ? selection.slice('catalog:'.length) : null,
        platform,
        sold_price: parseAmount(soldPrice),
        item_cost: parseAmount(cost),
        sold_on: soldOn,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <>
      <Modal
        eyebrow="Sale entry"
        title="Enter sale price and item cost."
        onClose={onClose}
        onSubmit={submit}
        footer={
          <>
            <Button type="submit" disabled={save.isPending}>
              Save sale
            </Button>
            <Button variant="soft" onClick={onClose}>
              Cancel
            </Button>
          </>
        }
      >
        <div className="form-grid">
          {error ? <div className="form-error form-grid__wide">{error}</div> : null}
          <Field label="Which set sold">
            {(id) => (
              <div className="input-row">
                <select
                  id={id}
                  className="select"
                  value={selection}
                  disabled={collectionId !== null}
                  onChange={(event) => {
                    setSelection(event.target.value);
                    setItemCost(null);
                  }}
                >
                  {options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {collectionId === null ? (
                  <Button variant="soft" small onClick={() => setPicking(true)}>
                    Browse
                  </Button>
                ) : null}
              </div>
            )}
          </Field>
          <Field label="Platform">
            {(id) => <Select id={id} value={platform} onChange={setPlatform} options={SALE_PLATFORMS} />}
          </Field>
          <Field label="Sold for">
            {(id) => <TextInput id={id} inputMode="decimal" value={soldPrice} onChange={setSoldPrice} autoFocus />}
          </Field>
          <Field label="Item cost">
            {(id) => <TextInput id={id} inputMode="decimal" value={cost} onChange={setItemCost} />}
          </Field>
          <Field label="Date sold">
            {(id) => <TextInput id={id} type="date" value={soldOn} onChange={setSoldOn} />}
          </Field>
          <div className="form-grid__wide">
            <Profit soldPrice={soldPrice} itemCost={cost} />
          </div>
        </div>
      </Modal>
      {picking ? (
        <CatalogPicker
          onPick={(record) => {
            setCatalogSet(record);
            setSelection(`catalog:${record.set_number}`);
            setItemCost(null);
          }}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </>
  );
}

/** Edit an existing sale without creating a duplicate. */
export function EditSaleDialog({ sale, onClose }: { sale: Sale; onClose: () => void }) {
  const [platform, setPlatform] = useState(sale.platform || SALE_PLATFORMS[0]);
  const [soldOn, setSoldOn] = useState(sale.sold_on || todayIso());
  const [soldPrice, setSoldPrice] = useState(sale.sold_price.toFixed(2));
  const [itemCost, setItemCost] = useState(sale.costs.toFixed(2));
  const [error, setError] = useState<string | null>(null);
  const save = useLedgerMutation((input: Parameters<typeof api.updateSale>[1]) => api.updateSale(sale.id, input), {
    success: () => 'Sale updated.',
  });
  const platforms = SALE_PLATFORMS.includes(platform as (typeof SALE_PLATFORMS)[number])
    ? SALE_PLATFORMS
    : [platform, ...SALE_PLATFORMS];

  const submit = () => {
    const problem = validate(soldPrice, itemCost, soldOn);
    if (problem) return setError(problem);
    setError(null);
    save.mutate(
      { platform, sold_on: soldOn, sold_price: parseAmount(soldPrice), item_cost: parseAmount(itemCost) },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal
      eyebrow="Edit sale"
      title={sale.title ? `${sale.set_number} - ${sale.title}` : 'Standalone sale'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <Button type="submit" disabled={save.isPending}>
            Save changes
          </Button>
          <Button variant="soft" onClick={onClose}>
            Cancel
          </Button>
        </>
      }
    >
      <div className="form-grid">
        {error ? <div className="form-error form-grid__wide">{error}</div> : null}
        <Field label="Platform">
          {(id) => <Select id={id} value={platform} onChange={setPlatform} options={platforms} />}
        </Field>
        <Field label="Date sold">{(id) => <TextInput id={id} type="date" value={soldOn} onChange={setSoldOn} />}</Field>
        <Field label="Sold for">
          {(id) => <TextInput id={id} inputMode="decimal" value={soldPrice} onChange={setSoldPrice} autoFocus />}
        </Field>
        <Field label="Item cost">
          {(id) => <TextInput id={id} inputMode="decimal" value={itemCost} onChange={setItemCost} />}
        </Field>
        <div className="form-grid__wide">
          <Profit soldPrice={soldPrice} itemCost={itemCost} />
        </div>
      </div>
    </Modal>
  );
}
