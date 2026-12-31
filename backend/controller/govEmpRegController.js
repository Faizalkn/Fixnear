const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const governmentEmployeeModel = require('../models/govEmployeeModel');
const { DEPARTMENTS } = require("../config/issueRouting");
const { sendEmployeeRegistrationEmail } = require("../utils/emailService");

const empRegPostData = async (req, res, next) => {
  try {
    const {
      name,
      email,
      phone,
      employeeId,
      department,
      designation,
      office,
      serviceArea,
      password,
    } = req.body;
    const profilepic = req.files?.profilepic?.[0]?.filename;
    const idproof = req.files?.idproof?.[0]?.filename;

    // Required fields
    if (
      !name ||
      !email ||
      !phone ||
      !employeeId ||
      !department ||
      !designation ||
      !office ||
      !serviceArea ||
      !profilepic ||
      !idproof ||
      !password
    ) {
      const error = new Error("Please enter all required fields");
      error.statusCode = 400;
      throw error;
    }

    // Name
    if (!/^[a-zA-Z\s]+$/.test(name.trim())) {
      const error = new Error("Invalid employee name");
      error.statusCode = 400;
      throw error;
    }

    // Email
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      const error = new Error("Invalid email address");
      error.statusCode = 400;
      throw error;
    }

    // Phone
    if (!/^[6-9][0-9]{9}$/.test(String(phone))) {
      const error = new Error("Invalid 10-digit phone number");
      error.statusCode = 400;
      throw error;
    }

    // Employee ID
    if (String(employeeId).trim().length < 3) {
      const error = new Error("Employee ID must contain at least 3 characters");
      error.statusCode = 400;
      throw error;
    }

    // Department
    const normalizedDepartment =
      typeof department === "string" ? department.trim() : "";
    if (!DEPARTMENTS.includes(normalizedDepartment)) {
      const error = new Error("Select a department from the approved list");
      error.statusCode = 400;
      throw error;
    }

    // Designation
    if (designation.trim().length < 2) {
      const error = new Error("Invalid designation");
      error.statusCode = 400;
      throw error;
    }

    // Office
    if (office.trim().length < 3) {
      const error = new Error("Office name must contain at least 3 characters");
      error.statusCode = 400;
      throw error;
    }

    // Service Area
    if (serviceArea.trim().length < 2) {
      const error = new Error("Invalid service area");
      error.statusCode = 400;
      throw error;
    }

    // ID Proof
    if (!idproof) {
      const error = new Error("Please upload your government ID proof");
      error.statusCode = 400;
      throw error;
    }
    if (!profilepic) {
      const error = new Error("Please upload your profile picture");
      error.statusCode = 400;
      throw error;
    }

    // Password
    if (password.length < 8) {
      const error = new Error("Password must be at least 8 characters");
      error.statusCode = 400;
      throw error;
    }
      const normalizedEmail = email.trim().toLowerCase();
      const existingUser = await governmentEmployeeModel.findOne({
        $or: [{ email: normalizedEmail }, { phone: String(phone) }],
      });
      if (existingUser) {
        const error = new Error(
          existingUser.email === normalizedEmail
            ? "Email already exists"
            : "Phone number already exists"
        );
        error.statusCode = 409;
        throw error;
      }
      const hashedPassword = await bcrypt.hash(password, 10);
      const createdEmployee = await governmentEmployeeModel.create({
    name: name,
    email: normalizedEmail,
    phone: phone,
    employeeId: employeeId,
    department: normalizedDepartment,
    designation: designation,
    office: office,
    serviceArea: serviceArea,
    profilepic: profilepic,
    idproof:idproof,
    password: hashedPassword
});
void sendEmployeeRegistrationEmail({
  to: createdEmployee.email,
  name: createdEmployee.name,
  email: createdEmployee.email,
  employeeId: createdEmployee.employeeId,
  department: createdEmployee.department,
  registrationDate: new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
  }).format(createdEmployee.createdAt),
}).catch((error) => console.error("Email notification failed:", error.message));

return res.status(201).json({
    success: true,
    message: "Government employee registered successfully. Awaiting admin verification."
});


    }
  catch (error) {
    next(error);
  }
};

module.exports = { empRegPostData };
