import fs from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { errorHandler, localOnly, notFound } from './http/middleware.js';
import { accessoriesRouter } from './routes/accessories.js';
import { catalogRouter } from './routes/catalog.js';
import { dataRouter } from './routes/data.js';
import { salesRouter } from './routes/sales.js';
import { setsRouter } from './routes/sets.js';
import type { Services } from './services/container.js';

export interface AppOptions {
  /** Built React client to serve (production). Omit in development, where Vite serves it. */
  clientDist?: string;
  /** Extra hostnames allowed besides localhost (only when HOST is changed on purpose). */
  allowedHosts?: string[];
}

export function createApp(services: Services, options: AppOptions = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('query parser', 'simple');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
          styleSrc: ["'self'", "'unsafe-inline'"],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(localOnly(options.allowedHosts));

  const api = express.Router();
  api.use(express.json({ limit: '1mb' }));
  api.get('/health', (_request, response) => {
    response.json({ ok: true });
  });
  api.use('/sets', setsRouter(services));
  api.use('/sales', salesRouter(services));
  api.use('/accessories', accessoriesRouter(services));
  api.use('/catalog', catalogRouter(services));
  api.use('/', dataRouter(services));
  api.use(notFound);
  app.use('/api', (_request, response, next) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', api);

  const clientDist = options.clientDist;
  if (clientDist && fs.existsSync(path.join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/).*/, (_request, response) => {
      response.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
