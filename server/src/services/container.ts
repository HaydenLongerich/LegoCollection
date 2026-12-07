import type { DatabaseSync } from 'node:sqlite';
import type { Catalog } from '../catalog/catalog.js';
import { AccessoriesRepository } from '../db/accessoriesRepository.js';
import { CollectionRepository } from '../db/collectionRepository.js';
import { DashboardRepository } from '../db/dashboardRepository.js';
import { SalesRepository } from '../db/salesRepository.js';
import { CollectionService } from './collectionService.js';
import type { ImageService } from './imageService.js';
import { SalesService } from './salesService.js';

export interface Services {
  db: DatabaseSync;
  databasePath: string;
  catalog: Catalog;
  images: ImageService;
  collection: CollectionService;
  sales: SalesService;
  accessories: AccessoriesRepository;
  dashboard: DashboardRepository;
}

export function createServices(options: {
  db: DatabaseSync;
  databasePath: string;
  catalog: Catalog;
  images: ImageService;
}): Services {
  const { db, catalog, images } = options;
  const collectionRepository = new CollectionRepository(db);
  return {
    ...options,
    collection: new CollectionService(collectionRepository, catalog, images),
    sales: new SalesService(db, new SalesRepository(db), collectionRepository, catalog),
    accessories: new AccessoriesRepository(db),
    dashboard: new DashboardRepository(db),
  };
}
