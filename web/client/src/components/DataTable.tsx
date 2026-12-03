import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  numeric?: boolean;
  clip?: boolean;
}

interface DataTableProps<T, K extends string | number> {
  label: string;
  rows: T[];
  columns: Column<T>[];
  getKey: (row: T) => K;
  selectedKey?: K | null;
  onSelect?: (key: K) => void;
  /** Double-click or Enter. */
  onActivate?: (row: T) => void;
  rowClassName?: (row: T) => string;
  emptyMessage?: string;
  maxHeight?: string;
}

export function DataTable<T, K extends string | number>({
  label,
  rows,
  columns,
  getKey,
  selectedKey = null,
  onSelect,
  onActivate,
  rowClassName,
  emptyMessage = 'Nothing to show yet.',
  maxHeight,
}: DataTableProps<T, K>) {
  const bodyRef = useRef<HTMLTableSectionElement>(null);

  useEffect(() => {
    if (selectedKey === null) return;
    const rowsInBody = bodyRef.current?.querySelectorAll<HTMLTableRowElement>('tr[data-key]') ?? [];
    const row = Array.from(rowsInBody).find((element) => element.dataset.key === String(selectedKey));
    row?.scrollIntoView?.({ block: 'nearest' });
  }, [selectedKey]);

  const move = (event: KeyboardEvent<HTMLTableRowElement>, index: number) => {
    const row = rows[index];
    if (event.key === 'Enter' && row) {
      onActivate?.(row);
      return;
    }
    const nextIndex = event.key === 'ArrowDown' ? index + 1 : event.key === 'ArrowUp' ? index - 1 : -1;
    const next = rows[nextIndex];
    if (!next) return;
    event.preventDefault();
    onSelect?.(getKey(next));
    const element = event.currentTarget.parentElement?.children[nextIndex] as HTMLElement | undefined;
    element?.focus();
  };

  return (
    <div className="card table-card" style={maxHeight ? { maxHeight } : undefined}>
      <table className="table" aria-label={label}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={column.numeric ? 'numeric' : undefined}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody ref={bodyRef}>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="table__empty">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row, index) => {
              const key = getKey(row);
              return (
                <tr
                  key={key}
                  data-key={key}
                  tabIndex={0}
                  aria-selected={key === selectedKey}
                  className={rowClassName?.(row)}
                  onClick={() => onSelect?.(key)}
                  onDoubleClick={() => onActivate?.(row)}
                  onKeyDown={(event) => move(event, index)}
                  onFocus={() => key !== selectedKey && onSelect?.(key)}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={
                        [column.numeric && 'numeric', column.clip && 'clip'].filter(Boolean).join(' ') || undefined
                      }
                    >
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
