const multer = require("multer");
const fs = require("fs");
const path = require("path");

// Helper function to ensure directory exists
const ensureDirectoryExists = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = "uploads/";
    ensureDirectoryExists(uploadDir);
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

// Special storage for favicons - saves to public folder
const faviconStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = "uploads/public/";
    ensureDirectoryExists(uploadDir);
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

// Special storage for logos - saves to public folder
const logoStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = "uploads/public/";
    ensureDirectoryExists(uploadDir);
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ storage });
const faviconUpload = multer({ storage: faviconStorage });
const logoUpload = multer({ storage: logoStorage });

module.exports = { upload, faviconUpload, logoUpload };
