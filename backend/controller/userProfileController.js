const bcrypt = require("bcrypt");
const path = require("path");
const User = require("../models/userModel");

const profileFields = [
  "name",
  "address",
  "state",
  "district",
  "village",
  "city",
];

const getUserProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userId).select(
      "name address state district taluk village city pincode profilepic phone whatsappNotificationsOptIn"
    );

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json(user);
  } catch (error) {
    return next(error);
  }
};

const getUserProfileName = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userId).select("name");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json({ name: user.name });
  } catch (error) {
    return next(error);
  }
};

const getUserProfilePhoto = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userId).select("profilepic");

    if (!user || !user.profilepic) {
      return res.status(404).json({ message: "Profile photo not found" });
    }

    const uploadDirectory = path.resolve(__dirname, "../uploads/users");
    const photoPath = path.resolve(uploadDirectory, user.profilepic);

    if (path.dirname(photoPath) !== uploadDirectory) {
      return res.status(400).json({ message: "Invalid profile photo path" });
    }

    res.set("Cache-Control", "private, no-store");
    return res.sendFile(photoPath, (error) => {
      if (error) {
        next(error);
      }
    });
  } catch (error) {
    return next(error);
  }
};

const updateUserProfile = async (req, res, next) => {
  try {
    const updates = {};

    for (const field of profileFields) {
      if (typeof req.body[field] !== "string") {
        const error = new Error(`${field} is required`);
        error.statusCode = 400;
        throw error;
      }

      updates[field] = req.body[field].trim();
    }

    const phone = String(req.body.phone || "").trim();
    const pincode = String(req.body.pincode || "").trim();

    if (!/^[a-zA-Z\s]+$/.test(updates.name)) {
      const error = new Error("Invalid name");
      error.statusCode = 400;
      throw error;
    }

    if (updates.address.length < 5) {
      const error = new Error("Address must contain at least 5 characters");
      error.statusCode = 400;
      throw error;
    }

    if (
      !/^[a-zA-Z\s]+$/.test(updates.state) ||
      !/^[a-zA-Z\s]+$/.test(updates.district) ||
      !/^[a-zA-Z\s]+$/.test(updates.village) ||
      !/^[a-zA-Z\s]+$/.test(updates.city)
    ) {
      const error = new Error("Invalid location details");
      error.statusCode = 400;
      throw error;
    }

    if (!/^[6-9][0-9]{9}$/.test(phone)) {
      const error = new Error("Invalid 10-digit phone number");
      error.statusCode = 400;
      throw error;
    }

    if (!/^[1-9][0-9]{5}$/.test(pincode)) {
      const error = new Error("Pincode must be 6 digits");
      error.statusCode = 400;
      throw error;
    }

    const phoneNumber = Number(phone);
    const existingUser = await User.findOne({
      phone: phoneNumber,
      _id: { $ne: req.user.userId },
    }).select("_id");

    if (existingUser) {
      const error = new Error("Phone number already exists");
      error.statusCode = 409;
      throw error;
    }

    updates.phone = phoneNumber;
    updates.pincode = Number(pincode);

    if (req.body.whatsappNotificationsOptIn !== undefined) {
      const whatsappOptIn = req.body.whatsappNotificationsOptIn;
      if (![true, false, "true", "false"].includes(whatsappOptIn)) {
        const error = new Error("Invalid WhatsApp notification preference");
        error.statusCode = 400;
        throw error;
      }

      updates.whatsappNotificationsOptIn =
        whatsappOptIn === true || whatsappOptIn === "true";
    }

    if (req.file) {
      updates.profilepic = req.file.filename;
    }

    const user = await User.findByIdAndUpdate(
      req.user.userId,
      { $set: updates },
      { new: true, runValidators: true }
    ).select(
      "name address state district village city pincode profilepic phone whatsappNotificationsOptIn"
    );

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json(user);
  } catch (error) {
    return next(error);
  }
};

const changeUserPassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string" ||
      typeof confirmPassword !== "string" ||
      !currentPassword ||
      !newPassword ||
      !confirmPassword
    ) {
      const error = new Error("All password fields are required");
      error.statusCode = 400;
      throw error;
    }

    if (newPassword.length < 8) {
      const error = new Error("Password must be at least 8 characters");
      error.statusCode = 400;
      throw error;
    }

    if (newPassword !== confirmPassword) {
      const error = new Error("New passwords do not match");
      error.statusCode = 400;
      throw error;
    }

    const user = await User.findById(req.user.userId);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const passwordMatches = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!passwordMatches) {
      const error = new Error("Current password is incorrect");
      error.statusCode = 400;
      throw error;
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    return res.status(200).json({ message: "Password updated successfully" });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getUserProfile,
  getUserProfileName,
  getUserProfilePhoto,
  updateUserProfile,
  changeUserPassword,
};
