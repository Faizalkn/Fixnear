const fs = require("fs");
const path = require("path");
const multer = require("multer");

const uploadDirectory = path.resolve(__dirname, "../uploads/employee-profiles");
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDirectory),
  filename: (_req, file, callback) => {
    callback(null, `${Date.now()}-${path.basename(file.originalname)}`);
  },
});

module.exports = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!allowedTypes.has(file.mimetype)) {
      const error = new Error("Profile photo must be PNG, JPG or WEBP");
      error.statusCode = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});
