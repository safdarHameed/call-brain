const { verifyToken } = require("../utils/jwt");
const User = require("../models/user");
const TeamMember = require("../models/TeamMember");

async function authMiddleware(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res
        .status(401)
        .json({ success: false, message: "No token provided" });
    }
    const token = authHeader.split(" ")[1];
    const payload = verifyToken(token);

    // Check if this is a team member token
    if (payload.type === "team_member") {
      const member = await TeamMember.findById(payload.id);
      if (!member || !member.isActive) {
        return res
          .status(401)
          .json({ success: false, message: "Team member not found or inactive" });
      }

      // Get the owner (agency or client)
      const owner = await User.findById(payload.ownerId);
      if (!owner || !owner.isActive) {
        return res
          .status(401)
          .json({ success: false, message: "Owner account not found or inactive" });
      }

      // Attach team member info to request
      req.teamMember = {
        id: member._id,
        email: member.email,
        name: member.name,
        accessLevel: member.accessLevel,
        ownerType: member.ownerType,
      };

      // Attach the owner as the user (so existing routes work)
      req.user = owner;
      req.isTeamMember = true;

      return next();
    }

    // Regular user authentication
    const user = await User.findById(payload.id);
    if (!user || !user.isActive) {
      return res
        .status(401)
        .json({ success: false, message: "User not found or inactive" });
    }
    // Check JWT version to handle password changes
    // if (payload.jwtVersion !== user.jwtVersion) {
    //   return res.status(401).json({ success: false, message: "Token expired" });
    // }

    req.user = user;
    req.isTeamMember = false;
    next();
  } catch (err) {
    return res
      .status(401)
      .json({ success: false, message: "Invalid or expired token" });
  }
}

module.exports = authMiddleware;
