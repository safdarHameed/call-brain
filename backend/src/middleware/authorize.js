/**
 * Usage: authorize('admin'), authorize('agency', 'client'), etc.
 */
function authorize(...allowedRoles) {
  return function (req, res, next) {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ error: "Forbidden: Insufficient permissions" });
    }
    next();
  };
}

module.exports = authorize;
