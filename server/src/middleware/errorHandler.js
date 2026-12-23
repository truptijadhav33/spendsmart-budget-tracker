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

  if (err?.type === 'encoding.unsupported' || err?.type === 'charset.unsupported') {
    return res.status(400).json({ message: 'Request body encoding is not supported' });
  }

  if (
    err?.expose === true &&
    (err?.status === 400 || err?.statusCode === 400)
  ) {
    return res.status(400).json({ message: 'Request body could not be read' });
  }

  if (err?.name === 'ValidationError' || err?.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid input' });
  }

  if (err?.code === 11000) {
    return res.status(400).json({ message: 'A record with that value already exists' });
  }

  console.error(err);
  return res.status(500).json({ message: 'Internal server error' });
}
