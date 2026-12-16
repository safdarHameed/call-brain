const express = require("express");
const router = express.Router();
const phoneNumbersController = require("../controllers/phoneNumbersController");
const authMiddleware = require("../middleware/auth");
const agencyAccessControl = require("../middleware/agencyAccessControl");
const { phoneNumberLimit } = require("../middleware/clientPlanLimit");

// Apply authentication middleware to all routes
router.use(authMiddleware);
router.use(agencyAccessControl);

// Get available phone numbers from Twilio
router.get("/available", phoneNumbersController.getAvailablePhoneNumbers);

// Get owned phone numbers
router.get("/owned", phoneNumbersController.getOwnedPhoneNumbers);

// List all phone numbers
router.get("/", phoneNumbersController.listPhoneNumbers);

// Get a single phone number
router.get("/:id", phoneNumbersController.getPhoneNumber);

// Buy a new phone number
router.post("/buy", phoneNumberLimit, phoneNumbersController.buyPhoneNumber);

// Register a phone number
router.post(
  "/register",
  phoneNumberLimit,
  phoneNumbersController.registerPhoneNumber
);

// Assign phone number to agent
router.post(
  "/assign-to-agent",
  phoneNumbersController.assignPhoneNumberToAgent
);

// Unassign phone number from agent
router.post(
  "/unassign-from-agent",
  phoneNumbersController.unassignPhoneNumberFromAgent
);

// Update phone number settings (PATCH)
router.patch(
  "/:phoneNumberSid",
  phoneNumbersController.updatePhoneNumber
);

// Unassign all phone numbers for an assistant
router.delete(
  "/unassign-all/:assistantId",
  phoneNumbersController.unassignAllPhoneNumbersForAssistant
);

// Reassign phone numbers for an assistant
router.post(
  "/reassign/:assistantId",
  phoneNumbersController.reassignPhoneNumbersForAssistant
);

// Reassign phone numbers for a client
router.post(
  "/reassign-client",
  phoneNumbersController.reassignPhoneNumbersForClient
);

// Delete a phone number
router.delete("/:id", phoneNumbersController.deletePhoneNumber);

module.exports = router;
