const jwt = require("jsonwebtoken");
const TeamMember = require("../models/TeamMember");
const User = require("../models/user");
const AppError = require("../utils/AppError");

/**
 * Middleware to authenticate team members
 * Can be used alongside regular auth middleware
 */
exports.authTeamMember = async (req, res, next) => {
  try {
    // Get token from header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next(new AppError("Not authenticated", 401));
    }

    const token = authHeader.split(" ")[1];
    
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check if this is a team member token
    if (decoded.type === "team_member") {
      const member = await TeamMember.findById(decoded.id);
      if (!member || !member.isActive) {
        return next(new AppError("Team member not found or inactive", 401));
      }

      // Get the owner (agency or client)
      const owner = await User.findById(decoded.ownerId);
      if (!owner) {
        return next(new AppError("Owner account not found", 401));
      }

      // Attach team member info to request
      req.teamMember = {
        id: member._id,
        email: member.email,
        name: member.name,
        accessLevel: member.accessLevel,
        ownerType: member.ownerType,
      };

      // Also attach the owner as the user (so existing routes work)
      req.user = owner;
      req.isTeamMember = true;
    }

    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError") {
      return next(new AppError("Invalid token", 401));
    }
    if (error.name === "TokenExpiredError") {
      return next(new AppError("Token expired", 401));
    }
    next(error);
  }
};

/**
 * Middleware to check if team member has required access level
 * Developers cannot access billing features
 */
exports.requireAdminAccess = (req, res, next) => {
  // If not a team member, allow (regular user has full access)
  if (!req.isTeamMember) {
    return next();
  }

  // Check if team member has admin access
  if (req.teamMember.accessLevel !== "admin") {
    return next(
      new AppError(
        "You do not have permission to access this feature. Admin access required.",
        403
      )
    );
  }

  next();
};

/**
 * List of routes/features that require admin access
 * Developers cannot access these
 */
exports.ADMIN_ONLY_FEATURES = [
  // Billing related
  "/subscriptions",
  "/stripe",
  "/credits",
  "/client-plans",
  "/agency-plans",
  // Plan management
  "/change-plan",
  "/create-checkout-session",
  "/customer-portal",
];

/**
 * Middleware to restrict billing features for developers
 */
exports.restrictBillingForDeveloper = (req, res, next) => {
  // If not a team member, allow (regular user has full access)
  if (!req.isTeamMember) {
    return next();
  }

  // If admin access, allow
  if (req.teamMember.accessLevel === "admin") {
    return next();
  }

  // Check if the route is a billing-related route
  const path = req.originalUrl.toLowerCase();
  const isBillingRoute = exports.ADMIN_ONLY_FEATURES.some((feature) =>
    path.includes(feature.toLowerCase())
  );

  if (isBillingRoute) {
    return next(
      new AppError(
        "You do not have permission to access billing features. Contact your administrator.",
        403
      )
    );
  }

  next();
};

