import { useState } from 'react';
import { ACCESSORY_CONDITIONS, type Accessory, type AccessoryInput, type AccessoryKind } from '@brickledger/shared';
import { api } from '../../api/client';
import { useLedgerMutation } from '../../api/hooks';
import { Modal } from '../../components/Modal';
import { Button, Field, Select, TextInput } from '../../components/ui';
import { CatalogPicker } from '../catalog/CatalogPicker';

export function AccessoryDialog({
  kind,
  existing,
  onClose,
}: {
  kind: AccessoryKind;
  existing?: Accessory;
  onClose: () => void;
}) {
  const [form, setForm] = useState<AccessoryInput>({
    set_number: existing?.set_number ?? '',
    title: existing?.title ?? '',
    theme: existing?.theme ?? '',
    condition: existing?.condition ?? 'Good',
    location: existing?.location ?? '',
    notes: existing?.notes ?? '',
  });
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const update = <K extends keyof AccessoryInput>(key: K, value: AccessoryInput[K]) =>
    setForm((current) => ({ ...current, [key]: value }));
  const noun = kind === 'Box' ? 'box' : 'instructions';
  const save = useLedgerMutation(
    (input: AccessoryInput) => (existing ? api.updateAccessory(existing.id, input) : api.createAccessory(kind, input)),
    { success: () => (existing ? 'Record updated.' : 'Record added.') },
  );

  const submit = () => {
    if (!form.set_number.trim() || !form.title.trim()) return setError('Set number and set name are required.');
    setError(null);
    save.mutate(form, { onSuccess: onClose });
  };

  return (
    <>
      <Modal
        eyebrow="Physical archive"
        title={`${existing ? 'Edit' : 'Add'} ${noun}`}
        onClose={onClose}
        onSubmit={submit}
        headerAction={
          <Button variant="soft" onClick={() => setPicking(true)}>
            Browse sets
          </Button>
        }
        footer={
          <>
            <Button type="submit" disabled={save.isPending}>
              Save
            </Button>
            <Button variant="soft" onClick={onClose}>
              Cancel
            </Button>
          </>
        }
      >
        <div className="form-grid">
          {error ? <div className="form-error form-grid__wide">{error}</div> : null}
          <Field label="Set number">
            {(id) => (
              <TextInput id={id} value={form.set_number} onChange={(value) => update('set_number', value)} autoFocus />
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
                options={ACCESSORY_CONDITIONS}
              />
            )}
          </Field>
          <Field label="Storage location">
            {(id) => <TextInput id={id} value={form.location} onChange={(value) => update('location', value)} />}
          </Field>
          <Field label="Notes" className="form-grid__wide">
            {(id) => (
              <textarea
                id={id}
                className="textarea"
                rows={4}
                value={form.notes}
                onChange={(event) => update('notes', event.target.value)}
              />
            )}
          </Field>
        </div>
      </Modal>
      {picking ? (
        <CatalogPicker
          onPick={(record) =>
            setForm((current) => ({
              ...current,
              set_number: record.set_number,
              title: record.name,
              theme: record.theme,
            }))
          }
          onClose={() => setPicking(false)}
        />
      ) : null}
    </>
  );
}
