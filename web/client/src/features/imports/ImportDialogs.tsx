import { useState } from 'react';
import { money, plural, type BrickEconomyPreview, type SpreadsheetPreview } from '@brickledger/shared';
import { api } from '../../api/client';
import { useLedgerMutation } from '../../api/hooks';
import { DataTable } from '../../components/DataTable';
import { ConfirmDialog, Modal } from '../../components/Modal';
import { Button } from '../../components/ui';

/** Review a BrickEconomy export and choose the status every set is imported with. */
export function BrickEconomyImportDialog({ preview, onClose }: { preview: BrickEconomyPreview; onClose: () => void }) {
  const [status, setStatus] = useState<'Keeping' | 'For sale'>('Keeping');
  const importSets = useLedgerMutation(() => api.importBrickEconomy(status, preview.records), {
    success: (result) => `Imported ${plural(result.imported, 'set record')} as ${status}.`,
  });

  return (
    <Modal
      eyebrow="BrickEconomy import"
      title="Review before the sets join your ledger."
      onClose={onClose}
      wide
      footer={
        <>
          <span className="dialog__foot-note">Theme, paid price, value, condition, and notes will be preserved.</span>
          <Button onClick={() => importSets.mutate(undefined, { onSuccess: onClose })} disabled={importSets.isPending}>
            Import as {status}
          </Button>
          <Button variant="soft" onClick={onClose}>
            Cancel
          </Button>
        </>
      }
    >
      <p style={{ margin: '0 0 4px', fontWeight: 700 }}>
        {preview.fileName} | {plural(preview.records.length, 'valid set record')}
      </p>
      {preview.skippedRows ? (
        <p className="muted" style={{ margin: '0 0 10px' }}>
          {plural(preview.skippedRows, 'blank or incomplete row')} skipped.
        </p>
      ) : null}
      <DataTable
        label="Sets to import"
        rows={preview.records.map((record, index) => ({ ...record, index }))}
        getKey={(row) => row.index}
        maxHeight="45vh"
        columns={[
          { key: 'set', header: 'SET #', render: (row) => row.set_number },
          { key: 'title', header: 'SET NAME', render: (row) => row.title },
          { key: 'theme', header: 'THEME', render: (row) => row.theme || '-' },
          { key: 'condition', header: 'CONDITION', render: (row) => row.condition },
          { key: 'paid', header: 'PAID', numeric: true, render: (row) => money(row.purchase_price) },
          { key: 'value', header: 'VALUE', numeric: true, render: (row) => money(row.estimated_value) },
        ]}
      />
      <fieldset style={{ border: 0, padding: 0, margin: '14px 0 0' }}>
        <legend className="eyebrow">Import every set as</legend>
        <div className="radio-row">
          {(
            [
              ['Keeping', 'Add to your personal collection'],
              ['For sale', 'Mark every imported set ready to sell'],
            ] as const
          ).map(([value, detail]) => (
            <label key={value} className="checkbox" style={{ fontWeight: 400 }}>
              <input type="radio" name="import-status" checked={status === value} onChange={() => setStatus(value)} />
              <strong>{value}</strong> - {detail}
            </label>
          ))}
        </div>
      </fieldset>
    </Modal>
  );
}

export function SpreadsheetImportDialog({ preview, onClose }: { preview: SpreadsheetPreview; onClose: () => void }) {
  const importSales = useLedgerMutation(() => api.importSpreadsheet(preview.records), {
    success: (result) => `Imported ${plural(result.imported, 'sold set record')}.`,
  });
  const skipped = preview.skippedRows ? `\n\nSkipped ${plural(preview.skippedRows, 'blank or incomplete row')}.` : '';
  return (
    <ConfirmDialog
      title="Import spreadsheet sales"
      message={`Import ${plural(preview.records.length, 'sold set record')} from MAIN?\n\nEach row will be added as a sold collection item and linked sale.${skipped}`}
      confirmLabel="Import sales"
      busy={importSales.isPending}
      onConfirm={() => importSales.mutate(undefined, { onSuccess: onClose })}
      onClose={onClose}
    />
  );
}
