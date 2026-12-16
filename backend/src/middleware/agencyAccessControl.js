const User = require("../models/user");

// Middleware to check if client's agency is blocked
module.exports = async function agencyAccessControl(req, res, next) {
  try {
    const user = req.user;
    if (!user || user.role !== "client") {
      return next(); // Only applies to clients
    }

    // Check if client's agency is blocked
    if (user.agencyId) {
      const agency = await User.findById(user.agencyId);
      if (
        agency &&
        agency.agencyAccessControl &&
        agency.agencyAccessControl.isBlocked
      ) {
        return res.status(403).json({
          error: "Access is blocked. Contact your agency.",
        });
      }
    }

    next();
  } catch (err) {
    console.error("Agency access control middleware error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};
