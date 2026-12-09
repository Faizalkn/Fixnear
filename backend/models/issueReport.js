
const mongoose = require("mongoose");
const {
  DEPARTMENTS,
  ISSUE_CATEGORIES,
  CATEGORY_ALIASES,
} = require("../config/issueRouting");

const reportIssueSchema = new mongoose.Schema(
  {
    // User who reported the issue
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Issue information
    title: {
      type: String,
      required: true,
      trim: true,
    },

    category: {
      type: String,
      required: true,
      enum: [
        ...ISSUE_CATEGORIES.map(({ value }) => value),
        ...Object.keys(CATEGORY_ALIASES),
      ],
    },

    routingDepartments: [
      {
        type: String,
        enum: DEPARTMENTS,
      },
    ],

    description: {
      type: String,
      required: true,
      trim: true,
    },

    severity: {
      type: String,
      enum: ["Low", "Medium", "High", "Critical"],
      default: "Medium",
    },

    // Uploaded issue images
    images: [
      {
        type: String,
      },
    ],

    // Issue location
    address: {
      type: String,
      required: true,
    },

    latitude: {
      type: Number,
      required: true,
    },

    longitude: {
      type: Number,
      required: true,
    },

    // Issue tracking
    status: {
      type: String,
      enum: [
        "Pending",
        "Verified",
        "Assigned",
        "In Progress",
        "Resolved",
        "Not Resolved",
        "Rejected",
      ],
      default: "Pending",
    },

    // Government employee assigned to the issue
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GovernmentEmployee",
      default: null,
    },

    // Resolution details
    resolutionDescription: {
      type: String,
      default: "",
    },

    resolvedImages: [
      {
        type: String,
      },
    ],

    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const ReportIssue = mongoose.model(
  "ReportIssue",
  reportIssueSchema
);

module.exports = ReportIssue;
