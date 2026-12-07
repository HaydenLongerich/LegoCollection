import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { CollectionSet, GallerySet, MissingSet, MyCollectionData, SetsSummary } from '@brickledger/shared';
import { mockApi, renderAt } from './render';

const baseSet: CollectionSet = {
  id: 1,
  set_number: '10316-1',
  title: 'Rivendell',
  theme: 'Icons',
  condition: 'Collection',
  quantity: 1,
  purchase_price: 499.99,
  estimated_value: 650,
  status: 'Keeping',
  notes: '',
  built: true,
  disassembled: false,
  has_box: false,
  has_instructions: false,
  created_at: '2026-01-01 10:00:00',
  updated_at: '2026-01-01 10:00:00',
  pieces: 6167,
};

const summary: SetsSummary = {
  owned: { count: 254, pieces: 162_366, paid: 9397.48, worth: 15_135 },
  sections: {
    Keeping: { count: 144, pieces: 0, paid: 5526.48, worth: 8031 },
    'For sale': { count: 110, pieces: 0, paid: 3871, worth: 7104 },
  },
};

describe('All Sets page', () => {
  it('shows sets, pieces, paid and worth totals in the header', async () => {
    mockApi({ '/api/sets': [baseSet], '/api/sets/summary': summary });
    renderAt('/sets');
    expect(await screen.findByText('254 SETS · 162,366 PIECES')).toBeInTheDocument();
    expect(screen.getByText('PAID $9,397.48 · WORTH $15,135.00')).toBeInTheDocument();
    expect(screen.getByText('144 sets - Paid $5.5k · Worth $8.0k')).toBeInTheDocument();
    expect(await screen.findByRole('cell', { name: 'Rivendell' })).toBeInTheDocument();
  });

  it('enables row actions once a set is selected', async () => {
    mockApi({ '/api/sets': [baseSet], '/api/sets/summary': summary });
    renderAt('/sets');
    const edit = screen.getByRole('button', { name: 'Edit' });
    expect(edit).toBeDisabled();
    await userEvent.click(await screen.findByRole('cell', { name: 'Rivendell' }));
    expect(edit).toBeEnabled();
  });
});

describe('Set dialog', () => {
  it('validates prices before saving', async () => {
    const fetchSpy = mockApi({ '/api/sets': [], '/api/sets/summary': summary });
    renderAt('/sets');
    await userEvent.click(screen.getByRole('button', { name: '+ Add a set' }));
    const dialog = await screen.findByRole('dialog', { hidden: true });
    await userEvent.type(within(dialog).getByLabelText('Set number'), '10316-1');
    await userEvent.type(within(dialog).getByLabelText('Set name'), 'Rivendell');
    const price = within(dialog).getByLabelText('Purchase price');
    await userEvent.clear(price);
    await userEvent.type(price, '-5');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add set', hidden: true }));
    expect(within(dialog).getByText('Prices cannot be negative.')).toBeInTheDocument();
    expect(fetchSpy.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });
});

describe('My Collection page', () => {
  const gallerySet = (overrides: Partial<GallerySet>): GallerySet => ({
    ...baseSet,
    year: 2019,
    catalog_parts: 198,
    has_image: false,
    variant: null,
    brand: null,
    ...overrides,
  });
  const missing: MissingSet = {
    set_number: '76916-1',
    name: 'Porsche 963',
    year: 2023,
    theme: 'Speed Champions',
    parts: 280,
    image_url: '',
    variant: '8-stud',
    brand: 'Porsche',
    has_image: false,
  };
  const data: MyCollectionData = {
    sets: [
      gallerySet({ id: 1 }),
      gallerySet({
        id: 2,
        set_number: '75890-1',
        title: 'Ferrari F40',
        theme: 'Speed Champions',
        variant: '6-stud',
        brand: 'Ferrari',
        pieces: 198,
      }),
    ],
    missing: [missing],
    totals: { count: 2, pieces: 6365, paid: 999.98, worth: 1300, built: 2 },
    speedChampions: {
      owned: 1,
      total: 2,
      built: 1,
      pieces: 198,
      variants: {
        '6-stud': { owned: 1, total: 1 },
        Polybags: { owned: 0, total: 0 },
        '8-stud': { owned: 0, total: 1 },
      },
    },
  };

  it('groups missing sets first, then Speed Champions variants, then themes', async () => {
    mockApi({ '/api/my-collection': data });
    renderAt('/collection');
    const headings = await screen.findAllByRole('heading', { level: 2 });
    expect(headings.map((heading) => heading.textContent)).toEqual([
      'Missing Speed Champions · 8-stud',
      'Speed Champions · 6-stud',
      'Icons',
    ]);
    expect(screen.getByText('1 / 2 sets')).toBeInTheDocument();
    expect(screen.getByText('50.0%')).toBeInTheDocument();
  });

  it('filters the gallery with the search box', async () => {
    mockApi({ '/api/my-collection': data });
    renderAt('/collection');
    await userEvent.type(await screen.findByRole('searchbox', { name: 'Search collection' }), 'ferrari');
    expect(await screen.findByText('1 of 2 sets')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Icons' })).not.toBeInTheDocument();
  });
});
