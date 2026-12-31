
const mongoose = require("mongoose");
const {
  DEPARTMENTS,
  ISSUE_CATEGORIES,
  CATEGORY_ALIASES,
} = require("../config/issueRouting");

const reportIssueSchema = new mongoose.Schema(
  {
    notificationDue: { type: Date, select: false, index: { sparse: true } },
    notificationAttempts: { type: Number, select: false },
    emailComplete: { type: Boolean, select: false },
    whatsappComplete: { type: Boolean, select: false },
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

    priority: {
      type: String,
      enum: ["Low", "Medium", "High", "Critical"],
      default: "Medium",
    },

    dueAt: {
      type: Date,
      default: function () {
        const dueDate = new Date(this.createdAt || Date.now());
        dueDate.setDate(dueDate.getDate() + 7);
        return dueDate;
      },
    },

    escalatedAt: {
      type: Date,
      default: null,
    },

    statusHistory: [
      {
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
          required: true,
        },
        changedBy: {
          type: mongoose.Schema.Types.ObjectId,
          refPath: "statusHistory.changedByModel",
          default: null,
        },
        changedByModel: {
          type: String,
          enum: ["Admin", "GovernmentEmployee", "User"],
          default: "User",
        },
        note: {
          type: String,
          trim: true,
          maxlength: 500,
          default: "",
        },
        changedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    assignmentHistory: [
      {
        employeeId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "GovernmentEmployee",
          required: true,
        },
        assignedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Admin",
          required: true,
        },
        assignedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    duplicateOf: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ReportIssue",
      default: null,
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

reportIssueSchema.index({ category: 1, latitude: 1, longitude: 1 });

const ReportIssue = mongoose.model(
  "ReportIssue",
  reportIssueSchema
);

module.exports = ReportIssue;
