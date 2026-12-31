const mongoose = require("mongoose");
const userschema = new mongoose.Schema(
  {
    notificationDue: { type: Date, select: false, index: { sparse: true } },
    notificationAttempts: { type: Number, select: false },
    role: {
      type: String,
      enum: ["USER"],
      default: "USER",
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    address: {
      type: String,
    },
    state: {
      type: String,
      default: "Kerala",
    },
    district: {
      type: String,
    },
    village: {
      type: String,
    },
    taluk: {
      type: String,
    },
    city: {
      type: String,
    },
    pincode: {
      type: Number,
    },
    profilepic: {
      type: String,
    },
    idproof: {
      type: String,
    },
    phone: {
      type: Number,
      required: false,
    },
    whatsappNotificationsOptIn: {
      type: Boolean,
      default: false,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    isBlocked: {
      type: Boolean,
      default: false,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
      required: false,
    },
    isProfileCompleted: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

userschema.index({ phone: 1 }, { unique: true, sparse: true });

 module.exports = mongoose.model("User", userschema);