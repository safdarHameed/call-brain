const express = require("express");
const router = express.Router();
const filesController = require("../controllers/filesController");
const authMiddleware = require("../middleware/auth");
const agencyAccessControl = require("../middleware/agencyAccessControl");
const { fileLimit } = require("../middleware/clientPlanLimit");
const { upload } = require("../middleware/multer");

// Apply authentication middleware to all routes
router.use(authMiddleware);
router.use(agencyAccessControl);

// List all files
router.get("/", filesController.listFiles);

// Get a single file
router.get("/:id", filesController.getFile);

// Upload a new file
router.post("/", fileLimit, upload.single("file"), filesController.uploadFile);

// Delete a file
router.delete("/:id", filesController.deleteFile);

module.exports = router;
