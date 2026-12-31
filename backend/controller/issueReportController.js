const ReportIssue = require("../models/issueReport");
const User = require("../models/userModel");
const { sendComplaintRegisteredEmail } = require("../utils/emailService");
const { sendComplaintRegisteredWhatsApp } = require("../utils/whatsappService");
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

    const issue = await ReportIssue.create({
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
    });

    let emailSent = false;
    let emailError = null;
    let whatsappSent = false;
    let whatsappError = null;
    const createdDate = issue.createdAt || new Date();
    const complaintId = `FN-${createdDate.getFullYear()}-${issue._id.toString().slice(-5).toUpperCase()}`;

    try {
      const user = await User.findById(req.user.userId).select(
        "name email phone whatsappNotificationsOptIn"
      );

      if (user?.email) {
        const date = createdDate.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        });

        void sendComplaintRegisteredEmail({
          to: user.email,
          name: user.name,
          complaintId,
          category: issue.category,
          address: issue.address,
          date,
          status: issue.status,
          relatedIssue: issue._id,
        }).catch((error) => console.error("Email notification failed:", error.message));

        emailSent = null; // The background send records its outcome in notification history.
      }

      if (user?.whatsappNotificationsOptIn && user.phone) {
        const date = createdDate.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        });
        const whatsappResult = await sendComplaintRegisteredWhatsApp({
          to: user.phone,
          name: user.name,
          complaintId,
          category: issue.category,
          address: issue.address,
          date,
          status: issue.status,
          relatedIssue: issue._id,
          initiatedBy: req.user.userId,
        });

        whatsappSent = whatsappResult.success;
        whatsappError = whatsappResult.error || null;
      }
    } catch (emailLookupError) {
      emailError = emailLookupError.message;
      whatsappError = emailLookupError.message;
    }

    emitIssueEvent("issueCreated", issue, { message: "New issue reported" });

    return res.status(201).json({
      success: true,
      message: "Issue reported successfully",
      issue,
      complaintId,
      emailSent,
      whatsappSent,
      ...(emailError ? { emailError } : {}),
      ...(whatsappError ? { whatsappError } : {}),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { createIssue };
