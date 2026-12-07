import { Router } from 'express';
import { collectionQuerySchema, setInputSchema } from '@brickledger/shared';
import { idParam } from '../http/middleware.js';
import type { Services } from '../services/container.js';

export function setsRouter({ collection }: Services): Router {
  const router = Router();

  router.get('/', (request, response) => {
    response.json(collection.list(collectionQuerySchema.parse(request.query)));
  });

  router.get('/summary', (_request, response) => {
    response.json(collection.summary());
  });

  router.get('/available-to-sell', (_request, response) => {
    response.json(collection.availableToSell());
  });

  router.get('/:id', (request, response) => {
    response.json(collection.get(idParam(request.params.id)));
  });

  router.post('/', (request, response) => {
    response.status(201).json(collection.create(setInputSchema.parse(request.body)));
  });

  /** Fields left out keep their stored values (e.g. box/instruction flags). */
  router.put('/:id', (request, response) => {
    const id = idParam(request.params.id);
    const existing = collection.get(id);
    const input = setInputSchema.parse({ ...existing, ...(request.body as object) });
    response.json(collection.update(id, input));
  });

  router.delete('/:id', (request, response) => {
    collection.delete(idParam(request.params.id));
    response.status(204).end();
  });

  return router;
}
