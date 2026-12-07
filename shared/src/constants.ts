export const STATUSES = ['Keeping', 'For sale', 'Parting out', 'Sold'] as const;
export type Status = (typeof STATUSES)[number];

export const CONDITIONS = ['Collection', 'New', 'Sealed', 'Used', 'Incomplete'] as const;
export type Condition = (typeof CONDITIONS)[number];

export const BUILT_FILTERS = ['All', 'Built', 'Not built'] as const;
export type BuiltFilter = (typeof BUILT_FILTERS)[number];

export const COLLECTION_SORTS = [
  'Status then A-Z',
  'Theme A-Z',
  'Alphabetical A-Z',
  'Alphabetical Z-A',
  'Highest paid',
  'Lowest paid',
  'Highest value',
  'Lowest value',
  'Newest added',
  'Oldest added',
] as const;
export type CollectionSort = (typeof COLLECTION_SORTS)[number];

export const ACCESSORY_KINDS = ['Box', 'Instructions'] as const;
export type AccessoryKind = (typeof ACCESSORY_KINDS)[number];

export const ACCESSORY_CONDITIONS = ['New', 'Good', 'Worn', 'Damaged', 'Incomplete', 'Complete'] as const;
export type AccessoryCondition = (typeof ACCESSORY_CONDITIONS)[number];

export const ACCESSORY_SORTS = ['Alphabetical A-Z', 'Alphabetical Z-A', 'Theme A-Z', 'Set number'] as const;
export type AccessorySort = (typeof ACCESSORY_SORTS)[number];

export const SALE_PLATFORMS = ['Facebook Marketplace', 'eBay'] as const;

export const SPEED_CHAMPIONS_VARIANTS = ['6-stud', 'Polybags', '8-stud'] as const;
export type SpeedChampionsVariant = (typeof SPEED_CHAMPIONS_VARIANTS)[number];

export const SPEED_CHAMPIONS_SORTS = ['Brand', 'Year released', 'Pieces (most–less)', 'Alphabetical order'] as const;
export type SpeedChampionsSort = (typeof SPEED_CHAMPIONS_SORTS)[number];

export const COLLECTION_EXPORT_COLUMNS = [
  { key: 'set_number', label: 'Set #', short: 'Set #' },
  { key: 'title', label: 'Set Name', short: 'Set name' },
  { key: 'theme', label: 'Theme', short: 'Theme' },
  { key: 'condition', label: 'Condition', short: 'Condition' },
  { key: 'purchase_price', label: 'Paid', short: 'Paid' },
  { key: 'estimated_value', label: 'Estimated Value', short: 'Value' },
  { key: 'status', label: 'Status', short: 'Status' },
  { key: 'notes', label: 'Notes', short: 'Notes' },
  { key: 'built', label: 'Built', short: 'Built' },
  { key: 'disassembled', label: 'Disassembled', short: 'Disassembled' },
  { key: 'has_box', label: 'Box', short: 'Box' },
  { key: 'has_instructions', label: 'Instructions', short: 'Instructions' },
  { key: 'created_at', label: 'Date Added', short: 'Date added' },
] as const;
export type CollectionExportColumn = (typeof COLLECTION_EXPORT_COLUMNS)[number]['key'];
export const COLLECTION_EXPORT_KEYS = COLLECTION_EXPORT_COLUMNS.map((column) => column.key) as [
  CollectionExportColumn,
  ...CollectionExportColumn[],
];

/** Upload ceilings shared by the client (early feedback) and server (enforcement). */
export const MAX_IMPORT_BYTES = 50 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 100_000;
