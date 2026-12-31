import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { SharedValidationError } from '@gebere/shared';
import { config } from '../config';

export class AppError extends Error {
  public statusCode: number;
  public code: string;
  public details?: unknown;

  constructor(message: string, statusCode = 500, code = 'INTERNAL_ERROR', details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404, 'NOT_FOUND');
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Access forbidden: you do not have permission to perform this action') {
    super(message, 403, 'FORBIDDEN');
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: unknown) {
    super(message, 400, 'BAD_REQUEST', details);
  }
}

export function errorHandler(
  err: Error | AppError,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
): void {
  // Body parser errors may contain the raw request, including passwords or photos.
  if ('type' in err && (err.type === 'entity.parse.failed' || err.type === 'entity.too.large')) {
    const large = err.type === 'entity.too.large';
    res.status(large ? 413 : 400).json({
      success: false,
      error: large
        ? { code: 'PAYLOAD_TOO_LARGE', message: 'This upload is too large.' }
        : { code: 'BAD_REQUEST', message: 'The request could not be read.' },
    });
    return;
  }

  if (err instanceof ZodError || err instanceof SharedValidationError) {
    const formattedErrors = err.errors.map((e) => ({
      path: e.path.join('.'),
      message: e.message,
    }));

    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data provided.',
        details: formattedErrors,
      },
    });
    return;
  }

  // Handle custom AppErrors
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    });
    return;
  }

  // Unexpected internal errors
  const isProd = config.isProduction;
  console.error('[UNHANDLED_ERROR]:', err);

  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: isProd
        ? 'An unexpected error occurred. Please contact support.'
        : err.message || 'Internal server error',
      ...(!isProd && { stack: err.stack }),
    },
  });
}
