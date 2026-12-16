const express = require("express");
const router = express.Router();
const domainController = require("../controllers/domainController");
const authMiddleware = require("../middleware/auth");
const authorizeAdmin = require("../middleware/authorizeAdmin");
const authorize = require("../middleware/authorize");

// Apply authentication middleware to all routes
router.use(authMiddleware);

// Connect a custom domain
router.post("/connect", domainController.connectDomain);

// List all domains for the authenticated user
router.get("/", domainController.listDomains);

// Get domain status
router.get("/status/:domain", domainController.getDomainStatus);

// Get domain configuration
router.get("/config/:domain", domainController.getDomainConfig);

// Verify domain ownership
router.post("/verify", domainController.verifyDomain);

// Disconnect a domain
router.delete("/disconnect/:domain", domainController.disconnectDomain);

// Update platform subdomain (admin only)
router.put(
  "/platform-subdomain",
  authorize("agency", "admin"),
  domainController.updatePlatformSubdomain
);

module.exports = router;
