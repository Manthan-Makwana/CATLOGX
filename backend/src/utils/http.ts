import type { Response, Request, NextFunction } from 'express';

export interface ApiSuccessOptions<T> {
  data: T;
  message?: string;
  meta?: Record<string, unknown>;
  statusCode?: number;
}

export function sendSuccess<T>(
  res: Response,
  { data, message, meta, statusCode = 200 }: ApiSuccessOptions<T>
): Response {
  return res.status(statusCode).json({
    success: true,
    ...(message ? { message } : {}),
    data,
    ...(meta ? { meta } : {}),
  });
}

export type AsyncHandler = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<unknown>;

export function asyncHandler(fn: AsyncHandler) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
