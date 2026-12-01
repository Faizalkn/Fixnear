const ReportIssue = require("../models/issueReport");


const allowedCategories = [
  "Pothole",
  "Streetlight",
  "Garbage",
  "Water Leakage",
  "Drainage",
  "Road Damage",
  "Damaged Roads",
  "Fallen Trees",
  "Other",
];

const createIssue = async (req, res, next) => {
  try {
    const { title, category, description, severity, address, latitude, longitude } = req.body;

    if (!title || !category || !description || !address || !latitude || !longitude) {
      const error = new Error("Please enter all required fields");
      error.statusCode = 400;
      throw error;
    }

    if (!allowedCategories.includes(category)) {
      const error = new Error("Invalid issue category");
      error.statusCode = 400;
      throw error;
    }

    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      const error = new Error("Invalid coordinates");
      error.statusCode = 400;
      throw error;
    }

    const issue = await ReportIssue.create({
      userId: req.user.userId,
      title,
      category: category === "Damaged Roads" ? "Road Damage" : category,
      description,
      severity: severity || "Medium",
      address,
      latitude: lat,
      longitude: lng,
      images: (req.files || []).map((file) => file.filename),
    });

    return res.status(201).json({
      success: true,
      message: "Issue reported successfully",
      issue,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { createIssue };
