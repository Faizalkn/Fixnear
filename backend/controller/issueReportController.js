const { timed } = require("../utils/requestTiming");
const ReportIssue = require("../models/issueReport");
const { emitIssueEvent } = require("../config/socket");
const {
  getCanonicalIssueCategory,
  getRoutingDepartments,
} = require("../config/issueRouting");

const createIssue = async (req, res, next) => {
  try {
    const { title, category, description, severity, address, latitude, longitude } = req.body;

    if (
      typeof title !== "string" ||
      !title.trim() ||
      !category ||
      typeof description !== "string" ||
      !description.trim() ||
      typeof address !== "string" ||
      !address.trim() ||
      latitude === undefined ||
      latitude === null ||
      latitude === "" ||
      longitude === undefined ||
      longitude === null ||
      longitude === ""
    ) {
      const error = new Error("Please enter all required fields");
      error.statusCode = 400;
      throw error;
    }

    const canonicalCategory = getCanonicalIssueCategory(category);
    if (!canonicalCategory) {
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

    const issue = await timed(req, "insert", () => ReportIssue.create({
      notificationDue: new Date(),
      userId: req.user.userId,
      title,
      category: canonicalCategory,
      routingDepartments: getRoutingDepartments(canonicalCategory),
      description,
      severity: severity || "Medium",
      statusHistory: [
        {
          status: "Pending",
          changedBy: req.user.userId,
          changedByModel: "User",
          note: "Complaint submitted",
        },
      ],
      address,
      latitude: lat,
      longitude: lng,
      images: (req.files || []).map((file) => file.filename),
    }));

    const createdDate = issue.createdAt || new Date();
    const complaintId = `FN-${createdDate.getFullYear()}-${issue._id.toString().slice(-5).toUpperCase()}`;

    const { notificationDue, ...savedIssue } = issue.toObject();
    res.status(201).json({
      success: true,
      message: "Issue reported successfully",
      issue: savedIssue,
      complaintId,
      emailSent: null,
      whatsappSent: null,
    });
    try {
      emitIssueEvent("issueCreated", issue, { message: "New issue reported" });
    } catch {
      console.error("Issue socket notification failed");
    }
  } catch (error) {
    next(error);
  }
};

module.exports = { createIssue };
