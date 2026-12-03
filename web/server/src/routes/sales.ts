import { Router } from 'express';
import { saleCreateSchema, saleUpdateSchema } from '@brickledger/shared';
import { idParam } from '../http/middleware.js';
import type { Services } from '../services/container.js';

export function salesRouter({ sales }: Services): Router {
  const router = Router();

  router.get('/', (_request, response) => {
    response.json(sales.list());
  });

  router.get('/:id', (request, response) => {
    response.json(sales.get(idParam(request.params.id)));
  });

  router.post('/', (request, response) => {
    response.status(201).json(sales.create(saleCreateSchema.parse(request.body)));
  });

  router.put('/:id', (request, response) => {
    response.json(sales.update(idParam(request.params.id), saleUpdateSchema.parse(request.body)));
  });

  router.delete('/:id', (request, response) => {
    sales.delete(idParam(request.params.id));
    response.status(204).end();
  });

  return router;
}
