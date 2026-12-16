/**
 * Wraps async route handlers to forward errors to the global error handler.
 * Usage: catchAsync(async (req, res, next) => { ... })
 */
module.exports = fn => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
