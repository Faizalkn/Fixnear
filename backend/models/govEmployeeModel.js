const mongoose = require("mongoose");
const { DEPARTMENTS } = require("../config/issueRouting");

const governmentEmployeeSchema = new mongoose.Schema(
  {
    notificationDue: { type: Date, select: false, index: { sparse: true } },
    notificationAttempts: { type: Number, select: false },
    role: {
    type: String,
    enum: ["GOVERNMENT_EMPLOYEE"],
    default: "GOVERNMENT_EMPLOYEE"
},
    // Personal Information
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    // Employee Information
    employeeId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    department: {
      type: String,
      required: true,
      trim: true,
      enum: DEPARTMENTS,
    },

    designation: {
      type: String,
      required: true,
      trim: true,
    },

    office: {
      type: String,
      required: true,
      trim: true,
    },

    serviceArea: {
      type: String,
      required: true,
      trim: true,
    },

    district: {
      type: String,
      trim: true,
      default: "",
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    idproof: {
      type: String,
      required: true,
    },

    profilepic: {
      type: String,
    },

    password: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

const GovernmentEmployee = mongoose.model(
  "GovernmentEmployee",
  governmentEmployeeSchema
);

module.exports = GovernmentEmployee;
