const { timed } = require("../utils/requestTiming");
const User = require("../models/userModel");
const jwt = require("jsonwebtoken");

const completeUserProfile = async (req, res, next) => {
  try {
    const requiredFields = [
      "phone",
      "address",
      "state",
      "district",
      "taluk",
      "village",
      "pincode",
    ];
    const profile = {};

    for (const field of requiredFields) {
      if (typeof req.body[field] !== "string" || !req.body[field].trim()) {
        const error = new Error(`${field} is required`);
        error.statusCode = 400;
        throw error;
      }
      profile[field] = req.body[field].trim();
    }

    if (!/^[6-9][0-9]{9}$/.test(profile.phone)) {
      const error = new Error("Enter a valid 10-digit phone number");
      error.statusCode = 400;
      throw error;
    }
    if (profile.address.length < 5) {
      const error = new Error("Address must contain at least 5 characters");
      error.statusCode = 400;
      throw error;
    }
    if (!/^[1-9][0-9]{5}$/.test(profile.pincode)) {
      const error = new Error("Pincode must be 6 digits");
      error.statusCode = 400;
      throw error;
    }

    const phone = Number(profile.phone);
    const existingPhone = await timed(req, "duplicateLookup", () => User.findOne({
      phone,
      _id: { $ne: req.user.userId },
    }).select("_id"));

    if (existingPhone) {
      const error = new Error("Phone number already exists");
      error.statusCode = 409;
      throw error;
    }

    const user = await timed(req, "profileSave", () => User.findByIdAndUpdate(
      req.user.userId,
      {
        $set: {
          ...profile,
          phone,
          pincode: Number(profile.pincode),
          isProfileCompleted: true,
        },
      },
      { returnDocument: "after", runValidators: true },
    ).select("name email role isProfileCompleted"));

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const accessToken = jwt.sign(
      { userId: user._id, role: user.role, isProfileCompleted: true },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: "15m" },
    );

    return res.status(200).json({ success: true, accessToken, user });
  } catch (error) {
    return next(error);
  }
};

module.exports = { completeUserProfile };
