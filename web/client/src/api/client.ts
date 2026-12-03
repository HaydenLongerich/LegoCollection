import type {
  Accessory,
  AccessoryInput,
  AccessoryKind,
  AccessoryQuery,
  ApiErrorBody,
  BrickEconomyPreview,
  BrickEconomyRecord,
  CatalogSet,
  CollectionExportQuery,
  CollectionQuery,
  CollectionSet,
  DashboardData,
  MyCollectionData,
  Sale,
  SaleCreateInput,
  SaleUpdateInput,
  SetInput,
  SetsSummary,
  SpreadsheetPreview,
  SpreadsheetSale,
  SystemInfo,
} from '@brickledger/shared';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type QueryValue = string | number | boolean | undefined;

function withQuery(path: string, query?: Record<string, QueryValue>): string {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(typeof init.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiError(response.status, body?.error ?? `Request failed (${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

const upload = (file: File): RequestInit => ({
  method: 'POST',
  body: file,
  headers: { 'Content-Type': 'application/octet-stream' },
});

export const api = {
  dashboard: () => request<DashboardData>('/dashboard'),
  myCollection: () => request<MyCollectionData>('/my-collection'),
  system: () => request<SystemInfo>('/system'),

  sets: (query: Partial<CollectionQuery> = {}) => request<CollectionSet[]>(withQuery('/sets', query)),
  setsSummary: () => request<SetsSummary>('/sets/summary'),
  availableToSell: () => request<CollectionSet[]>('/sets/available-to-sell'),
  set: (id: number) => request<CollectionSet>(`/sets/${id}`),
  createSet: (input: Partial<SetInput>) => request<CollectionSet>('/sets', json('POST', input)),
  updateSet: (id: number, input: Partial<SetInput>) => request<CollectionSet>(`/sets/${id}`, json('PUT', input)),
  deleteSet: (id: number) => request<void>(`/sets/${id}`, { method: 'DELETE' }),

  sales: () => request<Sale[]>('/sales'),
  createSale: (input: Partial<SaleCreateInput>) => request<Sale>('/sales', json('POST', input)),
  updateSale: (id: number, input: SaleUpdateInput) => request<Sale>(`/sales/${id}`, json('PUT', input)),
  deleteSale: (id: number) => request<void>(`/sales/${id}`, { method: 'DELETE' }),

  accessories: (query: AccessoryQuery) => request<Accessory[]>(withQuery('/accessories', query)),
  createAccessory: (kind: AccessoryKind, input: AccessoryInput) =>
    request<Accessory>('/accessories', json('POST', { ...input, kind })),
  updateAccessory: (id: number, input: AccessoryInput) => request<Accessory>(`/accessories/${id}`, json('PUT', input)),
  deleteAccessory: (id: number) => request<void>(`/accessories/${id}`, { method: 'DELETE' }),

  catalogSearch: (query: string, theme: string) =>
    request<CatalogSet[]>(withQuery('/catalog/search', { query, theme })),
  catalogThemes: () => request<string[]>('/catalog/themes'),
  catalogSet: (setNumber: string) => request<CatalogSet>(`/catalog/sets/${encodeURIComponent(setNumber)}`),

  previewBrickEconomy: (file: File) =>
    request<BrickEconomyPreview>(withQuery('/imports/brickeconomy/preview', { fileName: file.name }), upload(file)),
  importBrickEconomy: (status: 'Keeping' | 'For sale', records: BrickEconomyRecord[]) =>
    request<{ imported: number }>('/imports/brickeconomy', json('POST', { status, records })),
  previewSpreadsheet: (file: File) =>
    request<SpreadsheetPreview>(withQuery('/imports/spreadsheet/preview', { fileName: file.name }), upload(file)),
  importSpreadsheet: (records: SpreadsheetSale[]) =>
    request<{ imported: number }>('/imports/spreadsheet', json('POST', { records })),
};

export function imageUrl(setNumber: string): string {
  return `/api/catalog/images/${encodeURIComponent(setNumber)}`;
}

export function collectionExportUrl(query: CollectionExportQuery): string {
  const { columns, ...filters } = query;
  return `/api${withQuery('/exports/collection.csv', { ...filters, columns: columns.join(',') })}`;
}

export const salesExportUrl = '/api/exports/sales.csv';

export function accessoriesExportUrl(query: AccessoryQuery): string {
  return `/api${withQuery('/exports/accessories.csv', query)}`;
}
