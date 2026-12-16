/**
 * Generic request validation middleware.
 * Usage: validate(schema, property) — property is 'body', 'query', or 'params'
 */
module.exports = (schema, property = 'body') => (req, res, next) => {
  const { error } = schema.validate(req[property], { abortEarly: false });
  if (error) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: error.details.map(d => d.message)
      }
    });
  }
  next();
};
