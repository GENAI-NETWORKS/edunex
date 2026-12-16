import { Request, Response, NextFunction } from 'express';

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

export const errorHandler = (
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  console.error('[ERROR]', err);

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';

  // Prisma unique constraint
  if ((err as any).code === 'P2002') {
    res.status(409).json({ success: false, message: 'Duplicate entry', code: 'DUPLICATE' });
    return;
  }

  // Prisma not found
  if ((err as any).code === 'P2025') {
    res.status(404).json({ success: false, message: 'Record not found', code: 'NOT_FOUND' });
    return;
  }

  res.status(statusCode).json({ success: false, message });
};

export const createError = (message: string, statusCode = 500): AppError => {
  const err = new Error(message) as AppError;
  err.statusCode = statusCode;
  return err;
};
