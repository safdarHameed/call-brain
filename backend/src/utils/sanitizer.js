const xss = require("xss");
const { body, validationResult } = require("express-validator");

/**
 * Sanitize a string to prevent XSS attacks
 * @param {string} input - The input string to sanitize
 * @returns {string} - Sanitized string
 */
function sanitizeString(input) {
  if (typeof input !== "string") return input;
  return xss(input.trim());
}

/**
 * Sanitize an object recursively
 * @param {object} obj - The object to sanitize
 * @returns {object} - Sanitized object
 */
function sanitizeObject(obj) {
  if (typeof obj !== "object" || obj === null) return obj;

  const sanitized = Array.isArray(obj) ? [] : {};

  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === "string") {
      sanitized[key] = sanitizeString(value);
    } else if (typeof value === "object" && value !== null) {
      sanitized[key] = sanitizeObject(value);
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized;
}

/**
 * Sanitize email address
 * @param {string} email - Email to sanitize
 * @returns {string} - Sanitized email
 */
function sanitizeEmail(email) {
  if (typeof email !== "string") return email;
  return email.toLowerCase().trim();
}

/**
 * Sanitize password (validate length, but DON'T trim)
 * @param {string} password - Password to sanitize
 * @returns {string} - Validated password
 */
function sanitizePassword(password) {
  if (typeof password !== "string") return password;

  // Don't trim passwords - spaces can be intentional
  // Only validate length and basic requirements
  if (password.length < 6) {
    throw new Error("Password must be at least 6 characters long");
  }

  return password; // Return as-is, no trimming
}

/**
 * Sanitize URL
 * @param {string} url - URL to sanitize
 * @returns {string} - Sanitized URL
 */
function sanitizeUrl(url) {
  if (typeof url !== "string") return url;
  const sanitized = url.trim();

  // Basic URL validation
  try {
    new URL(sanitized);
    return sanitized;
  } catch {
    return "";
  }
}

/**
 * Sanitize file name
 * @param {string} filename - File name to sanitize
 * @returns {string} - Sanitized file name
 */
function sanitizeFilename(filename) {
  if (typeof filename !== "string") return filename;

  // Remove dangerous characters and limit length
  return filename
    .replace(/[<>:"/\\|?*]/g, "") // Remove dangerous characters
    .replace(/\s+/g, "_") // Replace spaces with underscores
    .substring(0, 255); // Limit length
}

/**
 * Sanitize phone number
 * @param {string} phone - Phone number to sanitize
 * @returns {string} - Sanitized phone number
 */
function sanitizePhone(phone) {
  if (typeof phone !== "string") return phone;

  // Remove all non-digit characters except + and -
  return phone.replace(/[^\d+\-]/g, "");
}

/**
 * Sanitize MongoDB ObjectId
 * @param {string} id - ObjectId to sanitize
 * @returns {string} - Sanitized ObjectId
 */
function sanitizeObjectId(id) {
  if (typeof id !== "string") return id;

  // MongoDB ObjectId is 24 hex characters
  const objectIdRegex = /^[0-9a-fA-F]{24}$/;
  return objectIdRegex.test(id) ? id : "";
}

/**
 * Sanitize request body
 * @param {object} req - Express request object
 * @param {object} res - Express response object
 * @param {function} next - Express next function
 */
function sanitizeRequestBody(req, res, next) {
  if (req.body) {
    req.body = sanitizeObject(req.body);
  }
  if (req.query) {
    req.query = sanitizeObject(req.query);
  }
  if (req.params) {
    req.params = sanitizeObject(req.params);
  }
  next();
}

/**
 * Validate and sanitize email
 */
const validateEmail = [
  body("email")
    .isEmail()
    .withMessage("Please provide a valid email address")
    .normalizeEmail()
    .trim(),
];

/**
 * Validate and sanitize password
 */
const validatePassword = [
  body("password")
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters long")
    // Don't trim passwords - spaces can be intentional
    .custom((value) => {
      if (typeof value !== "string") {
        throw new Error("Password must be a string");
      }
      return true;
    }),
];

/**
 * Validate and sanitize user registration
 */
const validateUserRegistration = [
  body("email")
    .isEmail()
    .withMessage("Please provide a valid email address")
    .normalizeEmail()
    .trim(),
  body("password")
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters long")
    // Don't trim passwords - spaces can be intentional
    .custom((value) => {
      if (typeof value !== "string") {
        throw new Error("Password must be a string");
      }
      return true;
    }),
  body("username")
    .optional()
    .isLength({ min: 2, max: 50 })
    .withMessage("Username must be between 2 and 50 characters")
    .trim()
    .escape(),
];

/**
 * Validate and sanitize client registration (includes locationId)
 */
const validateClientRegistration = [
  body("email")
    .isEmail()
    .withMessage("Please provide a valid email address")
    .normalizeEmail()
    .trim(),
  body("password")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters long")
    .custom((value) => {
      if (typeof value !== "string") {
        throw new Error("Password must be a string");
      }
      return true;
    }),
  body("locationId")
    .notEmpty()
    .withMessage("Location ID is required")
    .isLength({ min: 1, max: 100 })
    .withMessage("Location ID must be between 1 and 100 characters")
    .trim()
    .escape(),
  body("agentProvider")
    .notEmpty()
    .withMessage("Agent Provider is required")
    .isLength({ min: 1, max: 30 })
    .withMessage("Agent Provider must be between 1 and 30 characters")
    .trim()
    .escape(),
];
//  * Validate and sanitize plan creation
//  */
const validatePlanCreation = [
  body("name")
    .isLength({ min: 1, max: 100 })
    .withMessage("Plan name must be between 1 and 100 characters")
    .trim()
    .escape(),
  body("limits").isObject().withMessage("Limits must be an object"),
  body("prices").isArray().withMessage("Prices must be an array"),
  body("trial_days")
    .optional()
    .isInt({ min: 0, max: 365 })
    .withMessage("Trial days must be between 0 and 365"),
];

/**
 * Validate and sanitize agent creation
 */
const validateAgentCreation = [
  body("name")
    .isLength({ min: 1, max: 100 })
    .withMessage("Agent name must be between 1 and 100 characters")
    .trim()
    .escape(),
  body("description")
    .optional()
    .isLength({ max: 500 })
    .withMessage("Description must be less than 500 characters")
    .trim()
    .escape(),
  body("voice_id")
    .isLength({ min: 1 })
    .withMessage("Voice ID is required")
    .trim(),
];

/**
 * Validate and sanitize file upload
 */
const validateFileUpload = [
  body("name")
    .optional()
    .isLength({ min: 1, max: 255 })
    .withMessage("File name must be between 1 and 255 characters")
    .trim()
    .escape(),
];

/**
 * Check for validation errors
 */
function checkValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Validation failed",
        details: errors.array(),
      },
    });
  }
  next();
}

module.exports = {
  sanitizeString,
  sanitizeObject,
  sanitizeEmail,
  sanitizePassword,
  sanitizeUrl,
  sanitizeFilename,
  sanitizePhone,
  sanitizeObjectId,
  sanitizeRequestBody,
  validateEmail,
  validatePassword,
  validateUserRegistration,
  validateClientRegistration,
  validatePlanCreation,
  validateAgentCreation,
  validateFileUpload,
  checkValidationErrors,
};
