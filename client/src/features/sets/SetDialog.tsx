import { useState } from 'react';
import {
  CONDITIONS,
  STATUSES,
  parseAmount,
  type CatalogSet,
  type CollectionSet,
  type Condition,
  type Status,
} from '@brickledger/shared';
import { api } from '../../api/client';
import { useLedgerMutation, useSet } from '../../api/hooks';
import { Modal } from '../../components/Modal';
import { Button, Checkbox, Field, Loading, Select, TextInput } from '../../components/ui';
import { CatalogPicker } from '../catalog/CatalogPicker';

interface FormState {
  set_number: string;
  title: string;
  theme: string;
  condition: Condition;
  purchase_price: string;
  estimated_value: string;
  status: Status;
  notes: string;
  built: boolean;
  disassembled: boolean;
}

const EMPTY: FormState = {
  set_number: '',
  title: '',
  theme: '',
  condition: 'Used',
  purchase_price: '0',
  estimated_value: '0',
  status: 'Keeping',
  notes: '',
  built: false,
  disassembled: false,
};

function fromSet(set: CollectionSet): FormState {
  return {
    set_number: set.set_number,
    title: set.title,
    theme: set.theme,
    condition: set.condition,
    purchase_price: set.purchase_price.toFixed(2),
    estimated_value: set.estimated_value.toFixed(2),
    status: set.status,
    notes: set.notes,
    built: set.built,
    disassembled: set.disassembled,
  };
}

interface SetDialogProps {
  setId?: number | null;
  /** Prefill for a new set (e.g. "+ Add" on a missing Speed Champions card). */
  initial?: Partial<FormState>;
  onClose: () => void;
}

export function SetDialog({ setId = null, initial, onClose }: SetDialogProps) {
  const existing = useSet(setId);
  if (setId !== null && !existing.data) {
    return (
      <Modal eyebrow="Set card" title="Loading…" onClose={onClose} footer={null}>
        {existing.error ? <div className="form-error">{existing.error.message}</div> : <Loading />}
      </Modal>
    );
  }
  return <SetForm key={setId ?? 'new'} existing={existing.data} initial={initial} onClose={onClose} />;
}

function SetForm({
  existing,
  initial,
  onClose,
}: {
  existing?: CollectionSet;
  initial?: Partial<FormState>;
  onClose: () => void;
}) {
  const [form, setForm] = useState<FormState>(existing ? fromSet(existing) : { ...EMPTY, ...initial });
  const [error, setError] = useState<string | null>(null);
  const [catalogNote, setCatalogNote] = useState<{ text: string; ok: boolean }>({
    text: 'Search the included Sets catalogue',
    ok: false,
  });
  const [picking, setPicking] = useState(false);
  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const save = useLedgerMutation(
    (input: Parameters<typeof api.createSet>[0]) =>
      existing ? api.updateSet(existing.id, input) : api.createSet(input),
    { success: () => (existing ? 'Set updated.' : 'Set added.') },
  );

  const applyCatalogSet = (record: CatalogSet) => {
    setForm((current) => ({ ...current, set_number: record.set_number, title: record.name, theme: record.theme }));
    setCatalogNote({ text: `Selected: ${record.theme} - ${record.year ?? '?'} - ${record.parts} parts`, ok: true });
  };

  const find = async () => {
    const number = form.set_number.trim();
    if (!number) {
      setCatalogNote({ text: 'Type a set number first, such as 10316-1.', ok: false });
      return;
    }
    try {
      applyCatalogSet(await api.catalogSet(number));
    } catch {
      setCatalogNote({ text: `No local catalogue match was found for ${number}.`, ok: false });
    }
  };

  const submit = () => {
    const purchase = parseAmount(form.purchase_price);
    const estimated = parseAmount(form.estimated_value);
    if (Number.isNaN(purchase) || Number.isNaN(estimated)) return setError('Prices must be valid numbers.');
    if (purchase < 0 || estimated < 0) return setError('Prices cannot be negative.');
    if (!form.set_number.trim() || !form.title.trim()) return setError('Set number and set name are required.');
    setError(null);
    save.mutate({ ...form, purchase_price: purchase, estimated_value: estimated }, { onSuccess: onClose });
  };

  return (
    <>
      <Modal
        eyebrow="Set card"
        title={existing ? 'Edit the details that matter.' : 'Add a set to your ledger.'}
        onClose={onClose}
        onSubmit={submit}
        footer={
          <>
            <Button type="submit" disabled={save.isPending}>
              {existing ? 'Save changes' : 'Add set'}
            </Button>
            <Button variant="soft" onClick={onClose}>
              Cancel
            </Button>
          </>
        }
      >
        <div className="form-grid">
          {error ? <div className="form-error form-grid__wide">{error}</div> : null}
          <Field label="Set number" hint={catalogNote.text} hintTone={catalogNote.ok ? 'ok' : undefined}>
            {(id) => (
              <div className="input-row">
                <TextInput
                  id={id}
                  value={form.set_number}
                  onChange={(value) => update('set_number', value)}
                  autoFocus
                />
                <Button variant="soft" small onClick={find}>
                  Find
                </Button>
                <Button variant="ink" small onClick={() => setPicking(true)}>
                  Browse
                </Button>
              </div>
            )}
          </Field>
          <Field label="Set name">
            {(id) => <TextInput id={id} value={form.title} onChange={(value) => update('title', value)} />}
          </Field>
          <Field label="Theme">
            {(id) => <TextInput id={id} value={form.theme} onChange={(value) => update('theme', value)} />}
          </Field>
          <Field label="Condition">
            {(id) => (
              <Select
                id={id}
                value={form.condition}
                onChange={(value) => update('condition', value)}
                options={CONDITIONS}
              />
            )}
          </Field>
          <Field label="Purchase price">
            {(id) => (
              <TextInput
                id={id}
                inputMode="decimal"
                value={form.purchase_price}
                onChange={(value) => update('purchase_price', value)}
              />
            )}
          </Field>
          <Field label="Estimated value">
            {(id) => (
              <TextInput
                id={id}
                inputMode="decimal"
                value={form.estimated_value}
                onChange={(value) => update('estimated_value', value)}
              />
            )}
          </Field>
          <Field label="Collection status">
            {(id) => (
              <Select id={id} value={form.status} onChange={(value) => update('status', value)} options={STATUSES} />
            )}
          </Field>
          <Field label="Notes" className="form-grid__wide">
            {(id) => (
              <textarea
                id={id}
                className="textarea"
                rows={2}
                value={form.notes}
                onChange={(event) => update('notes', event.target.value)}
              />
            )}
          </Field>
          <div className="actions form-grid__wide" style={{ gap: 18 }}>
            <Checkbox label="Built" checked={form.built} onChange={(value) => update('built', value)} />
            <Checkbox
              label="Disassembled"
              checked={form.disassembled}
              onChange={(value) => update('disassembled', value)}
            />
          </div>
        </div>
      </Modal>
      {picking ? <CatalogPicker onPick={applyCatalogSet} onClose={() => setPicking(false)} /> : null}
    </>
  );
}
