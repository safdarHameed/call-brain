const express = require("express");
const router = express.Router();
const teamMemberController = require("../controllers/teamMemberController");
const auth = require("../middleware/auth");

// Public route - Team member login
router.post("/login", teamMemberController.teamMemberLogin);

// Protected routes - require authenticated user (agency or client)
// Get all team members
router.get("/", auth, teamMemberController.getTeamMembers);

// Add a new team member
router.post("/", auth, teamMemberController.addTeamMember);

// Update a team member
router.patch("/:memberId", auth, teamMemberController.updateTeamMember);

// Change team member password
router.patch(
  "/:memberId/password",
  auth,
  teamMemberController.changeTeamMemberPassword
);

// Delete a team member
router.delete("/:memberId", auth, teamMemberController.deleteTeamMember);

// Get team member profile (for logged in team member)
router.get("/profile", auth, teamMemberController.getTeamMemberProfile);

module.exports = router;

