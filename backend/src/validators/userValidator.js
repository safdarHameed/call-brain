/**
 * Example Joi schema for user registration.
 * All validator schemas should follow this pattern.
 */
const Joi = require('joi');

const registerSchema = Joi.object({
  name: Joi.string().min(2).max(50).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(8).max(128).required(),
  role: Joi.string().valid('admin', 'agency', 'whitelabel', 'client').required()
});

module.exports = {
  registerSchema
};
