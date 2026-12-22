import { AppError } from '../utils/AppError.js';

export function notFound(req, res, next) {
  next(new AppError(404, 'Route not found'));
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    return res.status(err.status).json({ message: err.message });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body must be valid JSON' });
  }

  if (err?.type === 'entity.too.large') {
    return res.status(400).json({ message: 'Request body is too large' });
  }

  console.error(err);
  return res.status(500).json({ message: 'Internal server error' });
}
