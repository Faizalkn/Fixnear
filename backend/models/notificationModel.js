const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    channel: {
      type: String,
      enum: ["email", "whatsapp"],
      required: true,
    },
    recipient: {
      type: String,
      required: true,
    },
    event: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["sent", "failed"],
      required: true,
    },
    messageId: {
      type: String,
      default: "",
    },
    failureReason: {
      type: String,
      default: "",
      maxlength: 1000,
    },
    relatedIssue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ReportIssue",
      default: null,
    },
    initiatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },
  },
  { timestamps: true }
);

notificationSchema.index({ createdAt: -1, channel: 1, status: 1 });

module.exports = mongoose.model("Notification", notificationSchema);
