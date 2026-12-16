/**
 * Google Calendar Routes
 */

const express = require("express");
const router = express.Router();
const googleCalendarController = require("../controllers/googleCalendarController");
const authMiddleware = require("../middleware/auth");

// OAuth callback is public (no auth required)
router.get("/oauth/callback", googleCalendarController.oauthCallback);

// Protected routes (require authentication)
router.use(authMiddleware);

// Start OAuth installation flow
router.get("/install", googleCalendarController.install);

// Get connection status
router.get("/status", googleCalendarController.getStatus);

// List calendars
router.get("/calendars", googleCalendarController.getCalendars);

// Update selected calendar
router.patch("/calendar", googleCalendarController.updateSelectedCalendar);

// Disconnect
router.post("/disconnect", googleCalendarController.disconnect);

module.exports = router;




