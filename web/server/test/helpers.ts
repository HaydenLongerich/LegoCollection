import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { CatalogSet } from '@brickledger/shared';
import { createApp } from '../src/app.js';
import { Catalog } from '../src/catalog/catalog.js';
import { openDatabase } from '../src/db/database.js';
import { createServices, type Services } from '../src/services/container.js';
import { ImageService } from '../src/services/imageService.js';

export const CATALOG: CatalogSet[] = [
  {
    set_number: '10316-1',
    name: 'Rivendell',
    year: 2023,
    theme: 'Icons',
    parts: 6167,
    image_url: 'https://cdn.rebrickable.com/media/sets/10316-1.jpg',
  },
  {
    set_number: '75192-1',
    name: 'Millennium Falcon',
    year: 2017,
    theme: 'Star Wars',
    parts: 7541,
    image_url: 'https://evil.example/falcon.jpg',
  },
  {
    set_number: '75890-1',
    name: 'Ferrari F40 Competizione',
    year: 2019,
    theme: 'Speed Champions',
    parts: 198,
    image_url: '',
  },
  { set_number: '76916-1', name: 'Porsche 963', year: 2023, theme: 'Speed Champions', parts: 280, image_url: '' },
  {
    set_number: '30342-1',
    name: 'Lamborghini Huracan Super Trofeo EVO',
    year: 2016,
    theme: 'Speed Champions',
    parts: 50,
    image_url: '',
  },
  {
    set_number: '66647-1',
    name: 'Speed Champions Bundle',
    year: 2020,
    theme: 'Speed Champions',
    parts: 600,
    image_url: '',
  },
];

export interface TestContext {
  services: Services;
  app: ReturnType<typeof createApp>;
  cacheDir: string;
  fetchCalls: string[];
  cleanup: () => void;
}

export function createTestContext(fetchImpl?: typeof fetch): TestContext {
  const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brickledger-test-'));
  const fetchCalls: string[] = [];
  const fakeFetch: typeof fetch = async (input) => {
    fetchCalls.push(String(input));
    return new Response('nope', { status: 404 });
  };
  const db = openDatabase(':memory:');
  const catalog = Catalog.fromRecords(CATALOG);
  const images = new ImageService(catalog, cacheDir, path.join(cacheDir, 'bundled'), fetchImpl ?? fakeFetch);
  const services = createServices({ db, databasePath: ':memory:', catalog, images });
  return {
    services,
    app: createApp(services),
    cacheDir,
    fetchCalls,
    cleanup: () => {
      db.close();
      fs.rmSync(cacheDir, { recursive: true, force: true });
    },
  };
}

export const sampleSet = {
  set_number: '10316-1',
  title: 'Rivendell',
  theme: 'Icons',
  condition: 'Collection',
  purchase_price: 499.99,
  estimated_value: 650,
  status: 'Keeping',
  notes: '',
  built: true,
} as const;
