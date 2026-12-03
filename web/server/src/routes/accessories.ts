import { Router } from 'express';
import { accessoryInputSchema, accessoryKindSchema, accessoryQuerySchema } from '@brickledger/shared';
import { NotFoundError } from '../http/errors.js';
import { idParam } from '../http/middleware.js';
import type { Services } from '../services/container.js';

export function accessoriesRouter({ accessories }: Services): Router {
  const router = Router();

  router.get('/', (request, response) => {
    response.json(accessories.list(accessoryQuerySchema.parse(request.query)));
  });

  router.post('/', (request, response) => {
    const body = request.body as { kind?: unknown };
    const kind = accessoryKindSchema.parse(body.kind);
    const id = accessories.create(kind, accessoryInputSchema.parse(body));
    response.status(201).json(accessories.get(id));
  });

  router.put('/:id', (request, response) => {
    const id = idParam(request.params.id);
    if (!accessories.update(id, accessoryInputSchema.parse(request.body))) {
      throw new NotFoundError('This record no longer exists. Refresh the list and try again.');
    }
    response.json(accessories.get(id));
  });

  router.delete('/:id', (request, response) => {
    if (!accessories.delete(idParam(request.params.id))) throw new NotFoundError('This record no longer exists.');
    response.status(204).end();
  });

  return router;
}
