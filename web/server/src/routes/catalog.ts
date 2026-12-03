import { Router } from 'express';
import { z } from 'zod';
import { catalogSearchSchema } from '@brickledger/shared';
import { NotFoundError } from '../http/errors.js';
import type { Services } from '../services/container.js';

const setNumberSchema = z.string().trim().min(1).max(40);

export function catalogRouter({ catalog, images }: Services): Router {
  const router = Router();

  router.get('/search', (request, response) => {
    const { query, theme, limit } = catalogSearchSchema.parse(request.query);
    response.json(catalog.search(query, theme, limit));
  });

  router.get('/themes', (_request, response) => {
    response.setHeader('Cache-Control', 'private, max-age=3600');
    response.json(catalog.themes());
  });

  router.get('/sets/:setNumber', (request, response) => {
    const record = catalog.lookup(setNumberSchema.parse(request.params.setNumber));
    if (!record) throw new NotFoundError('No catalogue match was found for that set number.');
    response.json(record);
  });

  router.get('/images/:setNumber', async (request, response) => {
    const image = await images.thumbnail(setNumberSchema.parse(request.params.setNumber));
    if (!image) throw new NotFoundError('No image is available for this set.');
    response.setHeader('Content-Type', 'image/png');
    response.setHeader('Cache-Control', 'private, max-age=604800');
    response.send(image);
  });

  return router;
}
