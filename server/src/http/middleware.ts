import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import type { ApiErrorBody } from '@brickledger/shared';
import { BadRequestError, HttpError } from './errors.js';

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

function hostnameOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value.includes('://') ? value : `http://${value}`).hostname;
  } catch {
    return null;
  }
}

/**
 * BrickLedger has no login, so it only answers requests addressed to this
 * computer. Checking Host blocks DNS-rebinding; checking Origin on writes
 * blocks other websites from posting to the API (CSRF).
 */
export function localOnly(extraHosts: string[] = []): RequestHandler {
  const allowed = new Set([...LOCAL_HOSTNAMES, ...extraHosts]);
  return (request, response, next) => {
    const host = hostnameOf(request.headers.host);
    if (!host || !allowed.has(host)) {
      response.status(421).json({ error: 'BrickLedger only accepts requests addressed to this computer.' });
      return;
    }
    const origin = request.headers.origin;
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && origin !== undefined) {
      const originHost = hostnameOf(origin);
      if (!originHost || !allowed.has(originHost)) {
        response.status(403).json({ error: 'Cross-site requests are not allowed.' });
        return;
      }
    }
    next();
  };
}

export function idParam(value: string | string[] | undefined): number {
  const id = Number(Array.isArray(value) ? value[0] : value);
  if (!Number.isSafeInteger(id) || id <= 0) throw new BadRequestError('Invalid id.');
  return id;
}

export const notFound: RequestHandler = (_request, response) => {
  response.status(404).json({ error: 'Not found.' } satisfies ApiErrorBody);
};

export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  void _next;
  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
    response.status(400).json({ error: details[0]?.message ?? 'Invalid request.', details } satisfies ApiErrorBody);
    return;
  }
  if (error instanceof HttpError) {
    response.status(error.status).json({ error: error.message } satisfies ApiErrorBody);
    return;
  }
  const status = (error as { status?: number; type?: string }).status;
  if (status === 413) {
    response.status(413).json({ error: 'That upload is too large.' } satisfies ApiErrorBody);
    return;
  }
  if (status === 400 && (error as { type?: string }).type === 'entity.parse.failed') {
    response.status(400).json({ error: 'The request body is not valid JSON.' } satisfies ApiErrorBody);
    return;
  }
  console.error(error);
  response.status(500).json({ error: 'Something went wrong on the BrickLedger server.' } satisfies ApiErrorBody);
};
