/**
 * Global error handler and 404 handler middleware.
 */
const AppError = require('../utils/AppError');

function notFoundHandler(req, res, next) {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Resource not found',
      details: { method: req.method, url: req.originalUrl }
    }
  });
}

function errorHandler(err, req, res, next) {
  // eslint-disable-next-line no-console
  console.error(err);

  // If error is an instance of AppError (operational/trusted error)
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.status.toUpperCase(),
        message: err.message,
        details: err.details || {}
      }
    });
  }

  // Programming or unknown error
  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
      details: process.env.NODE_ENV === 'development' ? { stack: err.stack } : {}
    }
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
