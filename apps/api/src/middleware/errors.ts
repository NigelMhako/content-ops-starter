import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

import { logError } from './logger';

export const notFoundHandler = (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
};

export const errorHandler = (err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    res.status(400).json({ error: err.flatten() });
    return;
  }

  const message = err instanceof Error ? err.message : 'Internal server error';
  logError('unhandled_error', { message, path: req.path, method: req.method });
  res.status(500).json({ error: 'Internal server error' });
};
