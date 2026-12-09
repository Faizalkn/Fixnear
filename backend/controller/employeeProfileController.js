const bcrypt = require("bcrypt");
const fs = require("fs");
const GovernmentEmployee = require("../models/govEmployeeModel");
const path = require("path");
const { DEPARTMENTS } = require("../config/issueRouting");

const profileFields = [
  "name",
  "department",
  "designation",
  "office",
  "serviceArea",
];
const profileSelect =
  "name email phone employeeId department designation office serviceArea profilepic";

const getEmployeeProfilePhoto = async (req, res, next) => {
  try {
    const employee = await GovernmentEmployee.findById(req.user.userId).select(
      "profilepic"
    );

    if (!employee || !employee.profilepic) {
      return res.status(404).json({ message: "Profile photo not found" });
    }

    const uploadDirectory = path.resolve(
      __dirname,
      "../uploads/employee-profiles"
    );
    const photoPath = path.resolve(uploadDirectory, employee.profilepic);
    if (path.dirname(photoPath) !== uploadDirectory || !fs.existsSync(photoPath)) {
      return res.status(404).json({ message: "Profile photo not found" });
    }

    res.set("Cache-Control", "private, no-store");
    return res.sendFile(photoPath, (error) => {
      if (error) next(error);
    });
  } catch (error) {
    return next(error);
  }
};

const updateEmployeeProfilePhoto = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Choose a profile photo to upload." });
    }

    const employee = await GovernmentEmployee.findByIdAndUpdate(
      req.user.userId,
      { $set: { profilepic: req.file.filename } },
      { new: true }
    ).select("profilepic");

    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    return res.status(200).json({
      message: "Profile photo updated successfully.",
      profilepic: employee.profilepic,
    });
  } catch (error) {
    return next(error);
  }
};

const getEmployeeProfile = async (req, res, next) => {
  try {
    const employee = await GovernmentEmployee.findById(
      req.user.userId
    ).select(profileSelect);

    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    return res.status(200).json(employee);
  } catch (error) {
    return next(error);
  }
};

const updateEmployeeProfile = async (req, res, next) => {
  try {
    const updates = {};

    for (const field of profileFields) {
      if (typeof req.body[field] !== "string" || !req.body[field].trim()) {
        return res.status(400).json({
          message: `${field} is required.`,
        });
      }

      updates[field] = req.body[field].trim();
    }

    if (!DEPARTMENTS.includes(updates.department)) {
      return res.status(400).json({
        message: "Select a department from the approved list.",
      });
    }

    const phone = String(req.body.phone || "").trim();
    if (!/^[6-9][0-9]{9}$/.test(phone)) {
      return res.status(400).json({
        message: "Enter a valid 10-digit phone number.",
      });
    }

    if (!/^[a-zA-Z\s]+$/.test(updates.name)) {
      return res.status(400).json({ message: "Enter a valid name." });
    }

    const phoneInUse = await GovernmentEmployee.findOne({
      phone,
      _id: { $ne: req.user.userId },
    }).select("_id");

    if (phoneInUse) {
      return res.status(409).json({
        message: "Phone number already belongs to another employee.",
      });
    }

    updates.phone = phone;

    const employee = await GovernmentEmployee.findByIdAndUpdate(
      req.user.userId,
      { $set: updates },
      { new: true, runValidators: true }
    ).select(profileSelect);

    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    return res.status(200).json({
      message: "Profile updated successfully.",
      employee,
    });
  } catch (error) {
    return next(error);
  }
};

const changeEmployeePassword = async (req, res, next) => {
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
      return res.status(400).json({
        message: "Complete all password fields.",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        message: "New password must be at least 8 characters.",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: "New passwords do not match.",
      });
    }

    const employee = await GovernmentEmployee.findById(req.user.userId);

    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    const passwordMatches = await bcrypt.compare(
      currentPassword,
      employee.password
    );

    if (!passwordMatches) {
      return res.status(400).json({
        message: "Current password is incorrect.",
      });
    }

    employee.password = await bcrypt.hash(newPassword, 10);
    await employee.save();

    return res.status(200).json({
      message: "Password updated successfully.",
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getEmployeeProfile,
  getEmployeeProfilePhoto,
  updateEmployeeProfilePhoto,
  updateEmployeeProfile,
  changeEmployeePassword,
};
