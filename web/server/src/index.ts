import { createApp } from './app.js';
import { Catalog } from './catalog/catalog.js';
import { loadConfig } from './config.js';
import { openDatabase } from './db/database.js';
import { createServices } from './services/container.js';
import { ImageService } from './services/imageService.js';
import path from 'node:path';

const config = loadConfig();
const db = openDatabase(config.databasePath);
const catalog = Catalog.load(config.CATALOG_DIR);
if (!catalog.available) console.warn(`Set catalogue not found in ${config.CATALOG_DIR}; catalogue search is disabled.`);
const images = new ImageService(catalog, config.imageCachePath, path.join(config.ASSETS_DIR, 'set-images'));
const services = createServices({ db, databasePath: config.databasePath, catalog, images });

const app = createApp(services, {
  clientDist: config.NODE_ENV === 'production' ? config.CLIENT_DIST : undefined,
  allowedHosts: ['127.0.0.1', 'localhost', '::1'].includes(config.HOST) ? [] : [config.HOST],
});

const server = app.listen(config.API_PORT, config.HOST, () => {
  console.log(`BrickLedger API on http://${config.HOST}:${config.API_PORT} (database: ${config.databasePath})`);
});

function shutdown(): void {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
