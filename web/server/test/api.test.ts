import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CollectionSet, DashboardData, MyCollectionData, Sale, SetsSummary } from '@brickledger/shared';
import { createTestContext, sampleSet, type TestContext } from './helpers.js';

let context: TestContext;
const api = () => request(context.app);

beforeEach(() => {
  context = createTestContext();
});
afterEach(() => context.cleanup());

async function addSet(overrides: Record<string, unknown> = {}): Promise<CollectionSet> {
  const response = await api()
    .post('/api/sets')
    .send({ ...sampleSet, ...overrides })
    .expect(201);
  return response.body as CollectionSet;
}

describe('sets', () => {
  it('creates, reads, updates and deletes a set with catalogue piece counts', async () => {
    const created = await addSet();
    expect(created).toMatchObject({ set_number: '10316-1', pieces: 6167, built: true, quantity: 1 });

    const updated = await api().put(`/api/sets/${created.id}`).send({ estimated_value: 700 }).expect(200);
    expect(updated.body).toMatchObject({ estimated_value: 700, title: 'Rivendell', built: true });

    await api().delete(`/api/sets/${created.id}`).expect(204);
    await api().get(`/api/sets/${created.id}`).expect(404);
  });

  it('keeps box and instruction flags when an edit leaves them out', async () => {
    const created = await addSet({ has_box: true, has_instructions: true });
    const updated = await api().put(`/api/sets/${created.id}`).send({ notes: 'shelf 2' }).expect(200);
    expect(updated.body).toMatchObject({ has_box: true, has_instructions: true, notes: 'shelf 2' });
  });

  it('normalises themes and strips BrickEconomy auto-notes', async () => {
    const created = await addSet({ theme: 'LEGO Ideas', notes: 'Imported from BrickEconomy\nYear: 2020\nMint box' });
    expect(created.theme).toBe('Ideas');
    expect(created.notes).toBe('Mint box');
  });

  it('filters, searches and sorts', async () => {
    await addSet({ title: 'Alpha', purchase_price: 10 });
    await addSet({ title: 'Beta', purchase_price: 30, status: 'For sale' });
    const forSale = await api().get('/api/sets').query({ status: 'For sale' }).expect(200);
    expect(forSale.body.map((set: CollectionSet) => set.title)).toEqual(['Beta']);
    const sorted = await api().get('/api/sets').query({ sort: 'Highest paid' }).expect(200);
    expect(sorted.body.map((set: CollectionSet) => set.title)).toEqual(['Beta', 'Alpha']);
    const searched = await api().get('/api/sets').query({ query: 'alp' }).expect(200);
    expect(searched.body).toHaveLength(1);
  });

  it('rejects invalid input with a readable message', async () => {
    const response = await api()
      .post('/api/sets')
      .send({ ...sampleSet, purchase_price: -5 })
      .expect(400);
    expect(response.body.error).toMatch(/negative/i);
    await api()
      .post('/api/sets')
      .send({ ...sampleSet, status: 'Lost' })
      .expect(400);
    await api().get('/api/sets/abc').expect(400);
  });

  it('summarises owned sets without sold ones', async () => {
    await addSet({ purchase_price: 100, estimated_value: 150 });
    await addSet({ purchase_price: 50, estimated_value: 80, status: 'For sale' });
    await addSet({ purchase_price: 999, estimated_value: 999, status: 'Sold' });
    const summary = (await api().get('/api/sets/summary').expect(200)).body as SetsSummary;
    expect(summary.owned).toEqual({ count: 2, pieces: 6167 * 2, paid: 150, worth: 230 });
    expect(summary.sections.Keeping.count).toBe(1);
    expect(summary.sections['For sale'].paid).toBe(50);
  });
});

describe('sales', () => {
  it('marks the set sold, stores the item cost as fees, and restores it when deleted', async () => {
    const set = await addSet({ status: 'For sale' });
    const sale = (
      await api()
        .post('/api/sales')
        .send({ collection_id: set.id, platform: 'eBay', sold_price: 600, item_cost: 499.99, sold_on: '2026-01-02' })
        .expect(201)
    ).body as Sale;
    expect(sale).toMatchObject({ fees: 499.99, costs: 499.99, set_number: '10316-1', notes: 'Item cost: $499.99' });
    expect(sale.net).toBeCloseTo(100.01);
    expect((await api().get(`/api/sets/${set.id}`)).body.status).toBe('Sold');

    await api()
      .post('/api/sales')
      .send({ collection_id: set.id, sold_price: 1, item_cost: 0, sold_on: '2026-01-03' })
      .expect(400);

    await api().delete(`/api/sales/${sale.id}`).expect(204);
    expect((await api().get(`/api/sets/${set.id}`)).body.status).toBe('For sale');
  });

  it('adds a catalogue set as sold when selling something not in the ledger', async () => {
    const sale = (
      await api()
        .post('/api/sales')
        .send({ catalog_set_number: '75192', sold_price: 800, item_cost: 700, sold_on: '2026-02-01' })
        .expect(201)
    ).body as Sale;
    expect(sale.title).toBe('Millennium Falcon');
    const sold = (await api().get('/api/sets').query({ status: 'Sold' })).body as CollectionSet[];
    expect(sold[0]).toMatchObject({ purchase_price: 700, estimated_value: 800 });
  });

  it('edits a sale and validates dates', async () => {
    const sale = (
      await api().post('/api/sales').send({ sold_price: 10, item_cost: 4, sold_on: '2026-03-01' }).expect(201)
    ).body as Sale;
    expect(sale.title).toBeNull();
    const updated = await api()
      .put(`/api/sales/${sale.id}`)
      .send({ platform: 'eBay', sold_price: 12, item_cost: 5, sold_on: '2026-03-02' })
      .expect(200);
    expect(updated.body).toMatchObject({ sold_price: 12, fees: 5, net: 7 });
    await api()
      .put(`/api/sales/${sale.id}`)
      .send({ platform: 'eBay', sold_price: 12, item_cost: 5, sold_on: '2026-02-30' })
      .expect(400);
  });
});

describe('dashboard and gallery', () => {
  it('reports metrics, recent sales and activity', async () => {
    await addSet({ purchase_price: 100, estimated_value: 150, status: 'For sale' });
    await api().post('/api/sales').send({ sold_price: 50, item_cost: 20, sold_on: '2026-01-01' }).expect(201);
    const data = (await api().get('/api/dashboard').expect(200)).body as DashboardData;
    expect(data.metrics).toMatchObject({
      items: 1,
      paid: 100,
      value: 150,
      listed_paid: 100,
      net_sales: 30,
      sales_count: 1,
    });
    expect(data.recentSales).toHaveLength(1);
    expect(data.activity.map((event) => event.kind).sort()).toEqual(['sale', 'set']);
  });

  it('tracks Speed Champions completion by variant and lists missing sets', async () => {
    await addSet({ set_number: '75890-1', title: 'Ferrari F40', theme: 'Speed Champions', built: true });
    await addSet({ set_number: '10316-1', condition: 'Used' }); // not in My Collection
    const data = (await api().get('/api/my-collection').expect(200)).body as MyCollectionData;
    expect(data.sets).toHaveLength(1);
    expect(data.sets[0]).toMatchObject({ variant: '6-stud', brand: 'Ferrari', pieces: 198 });
    expect(data.speedChampions).toMatchObject({ owned: 1, total: 3, built: 1, pieces: 198 });
    expect(data.speedChampions.variants).toEqual({
      '6-stud': { owned: 1, total: 1 },
      Polybags: { owned: 0, total: 1 },
      '8-stud': { owned: 0, total: 1 },
    });
    expect(data.missing.map((set) => set.set_number).sort()).toEqual(['30342-1', '76916-1']);
    expect(data.totals).toMatchObject({ count: 1, built: 1 });
  });
});

describe('accessories', () => {
  it('keeps boxes and instructions separate', async () => {
    const box = await api()
      .post('/api/accessories')
      .send({ kind: 'Box', set_number: '10316-1', title: 'Rivendell', location: 'Garage' })
      .expect(201);
    expect(box.body).toMatchObject({ kind: 'Box', condition: 'Good' });
    expect((await api().get('/api/accessories').query({ kind: 'Instructions' })).body).toHaveLength(0);
    await api()
      .put(`/api/accessories/${box.body.id}`)
      .send({ set_number: '10316-1', title: 'Rivendell', condition: 'Worn' })
      .expect(200);
    await api().post('/api/accessories').send({ kind: 'Poster', set_number: '1', title: 'x' }).expect(400);
    await api().delete(`/api/accessories/${box.body.id}`).expect(204);
  });
});

describe('exports', () => {
  it('neutralises spreadsheet formulas and honours chosen columns', async () => {
    await addSet({ title: '=HYPERLINK("https://example.invalid")', notes: '  +SUM(1,1)' });
    const response = await api()
      .get('/api/exports/collection.csv')
      .query({ columns: 'title,notes,purchase_price' })
      .expect(200)
      .expect('content-type', /text\/csv/);
    const lines = response.text
      .replace(/^\uFEFF/, '')
      .trim()
      .split('\r\n');
    expect(lines[0]).toBe('Set Name,Paid,Notes');
    expect(lines[1]).toBe('"\t=HYPERLINK(""https://example.invalid"")",$499.99,"\t+SUM(1,1)"');
  });
});

describe('request guards', () => {
  it('rejects requests for other hostnames (DNS rebinding)', async () => {
    await api().get('/api/health').set('Host', 'evil.example').expect(421);
    await api().get('/api/health').set('Host', 'localhost:5174').expect(200);
  });

  it('rejects writes coming from other websites', async () => {
    await api().post('/api/sets').set('Origin', 'https://evil.example').send(sampleSet).expect(403);
    await api().post('/api/sets').set('Origin', 'http://localhost:5173').send(sampleSet).expect(201);
  });

  it('never downloads images from hosts outside the allowlist', async () => {
    await api().get('/api/catalog/images/75192-1').expect(404);
    await api().get('/api/catalog/images/10316-1').expect(404);
    expect(context.fetchCalls).toEqual(['https://cdn.rebrickable.com/media/sets/10316-1.jpg']);
  });
});
