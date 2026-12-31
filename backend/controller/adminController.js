const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const User = require("../models/userModel");
const GovernmentEmployee = require("../models/govEmployeeModel");
const Admin = require("../models/adminModel");
const Issue = require("../models/issueReport");
const AdminActivity = require("../models/adminActivityModel");
const Notification = require("../models/notificationModel");
const { sendEmail } = require("../utils/emailService");
const { DEPARTMENTS } = require("../config/issueRouting");
const { emitIssueEvent } = require("../config/socket");

const pageOptions = (query) => {
  const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(Number.parseInt(query.limit, 10) || 20, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
};

const safeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getDescriptionSimilarity = (first, second) => {
  const toWords = (value) =>
    new Set(
      String(value || "")
        .toLowerCase()
        .match(/[a-z0-9]{3,}/g) || []
    );
  const firstWords = toWords(first);
  const secondWords = toWords(second);
  if (!firstWords.size || !secondWords.size) return 0;
  const intersection = [...firstWords].filter((word) => secondWords.has(word)).length;
  const union = new Set([...firstWords, ...secondWords]).size;
  return intersection / union;
};

const recordActivity = (adminId, action, entityType, entityId, details = "") =>
  AdminActivity.create({ adminId, action, entityType, entityId, details });

const getAdminComplaints = async (req, res, next) => {
  try {
    const { page, limit, skip } = pageOptions(req.query);
    const query = {};
    const { status, department, severity, district, search } = req.query;

    if (status) query.status = status;
    if (severity) query.severity = severity;
    if (department) query.routingDepartments = department;

    if (district) {
      const users = await User.find({
        district: new RegExp(`^${safeRegex(district)}$`, "i"),
      }).select("_id");
      query.userId = { $in: users.map((user) => user._id) };
    }

    if (search && String(search).trim()) {
      const term = String(search).trim();
      const clauses = [{ title: new RegExp(safeRegex(term), "i") }];
      if (mongoose.isValidObjectId(term)) clauses.push({ _id: term });

      const matchingUsers = await User.find({
        name: new RegExp(safeRegex(term), "i"),
      }).select("_id");
      if (matchingUsers.length) {
        clauses.push({ userId: { $in: matchingUsers.map(({ _id }) => _id) } });
      }

      query.$or = clauses;
    }

    const [total, complaints] = await Promise.all([
      Issue.countDocuments(query),
      Issue.find(query)
        .populate("userId", "name email phone district")
        .populate("assignedTo", "name department employeeId")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    return res.status(200).json({
      complaints,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      filters: { statuses: Issue.schema.path("status").enumValues, departments: DEPARTMENTS },
    });
  } catch (error) {
    return next(error);
  }
};

const getAdminComplaint = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.complaintId)) {
      return res.status(400).json({ message: "Invalid complaint ID" });
    }

    const complaint = await Issue.findById(req.params.complaintId)
      .populate("userId", "name email phone district city address createdAt")
      .populate("assignedTo", "name email phone department designation employeeId serviceArea")
      .populate("assignmentHistory.employeeId", "name department employeeId")
      .populate("assignmentHistory.assignedBy", "name")
      .populate("statusHistory.changedBy", "name")
      .lean();

    if (!complaint) {
      return res.status(404).json({ message: "Complaint not found" });
    }

    const tolerance = 0.005;
    const nearbyCandidates = await Issue.find({
      _id: { $ne: complaint._id },
      category: complaint.category,
      latitude: { $gte: complaint.latitude - tolerance, $lte: complaint.latitude + tolerance },
      longitude: { $gte: complaint.longitude - tolerance, $lte: complaint.longitude + tolerance },
    })
      .select("title description category status address latitude longitude createdAt")
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();
    const duplicateCandidates = nearbyCandidates
      .map((candidate) => ({
        ...candidate,
        similarity: getDescriptionSimilarity(
          complaint.description,
          candidate.description
        ),
      }))
      .filter(
        (candidate) =>
          candidate.similarity >= 0.2 ||
          candidate.title.toLowerCase() === complaint.title.toLowerCase()
      );

    return res.status(200).json({ complaint, duplicateCandidates });
  } catch (error) {
    return next(error);
  }
};

const updateAdminComplaint = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.complaintId)) {
      return res.status(400).json({ message: "Invalid complaint ID" });
    }

    const { status, priority, routingDepartments, note } = req.body;
    const updates = {};
    const history = [];

    if (status !== undefined) {
      const validStatuses = Issue.schema.path("status").enumValues;
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: "Invalid complaint status" });
      }
      if (typeof note !== "undefined" && typeof note !== "string") {
        return res.status(400).json({ message: "Status note must be text" });
      }
      updates.status = status;
      updates.resolvedAt = status === "Resolved" ? new Date() : null;
      history.push({
        status,
        changedBy: req.user.userId,
        changedByModel: "Admin",
        note: (note || "").trim(),
      });
    }

    if (priority !== undefined) {
      if (!["Low", "Medium", "High", "Critical"].includes(priority)) {
        return res.status(400).json({ message: "Invalid complaint priority" });
      }
      updates.priority = priority;
    }

    if (routingDepartments !== undefined) {
      if (
        !Array.isArray(routingDepartments) ||
        routingDepartments.some((departmentName) => !DEPARTMENTS.includes(departmentName))
      ) {
        return res.status(400).json({ message: "Select valid complaint departments" });
      }
      updates.routingDepartments = [...new Set(routingDepartments)];
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: "No supported complaint changes supplied" });
    }

    const update = { $set: updates };
    if (history.length) update.$push = { statusHistory: { $each: history } };
    const complaint = await Issue.findByIdAndUpdate(
      req.params.complaintId,
      update,
      { new: true, runValidators: true }
    )
      .populate("userId", "name email")
      .populate("assignedTo", "name department")
      .lean();

    if (!complaint) {
      return res.status(404).json({ message: "Complaint not found" });
    }

    await recordActivity(
      req.user.userId,
      "Updated complaint",
      "Complaint",
      complaint._id,
      `Changed fields: ${Object.keys(updates).join(", ")}`
    );
    emitIssueEvent("issueStatusChanged", complaint, { message: "Complaint updated by admin" });
    return res.status(200).json({ message: "Complaint updated", complaint });
  } catch (error) {
    return next(error);
  }
};

const assignAdminComplaint = async (req, res, next) => {
  try {
    const { employeeId } = req.body;
    if (
      !mongoose.isValidObjectId(req.params.complaintId) ||
      !mongoose.isValidObjectId(employeeId)
    ) {
      return res.status(400).json({ message: "Valid complaint and employee IDs are required" });
    }

    const [complaint, employee] = await Promise.all([
      Issue.findById(req.params.complaintId),
      GovernmentEmployee.findOne({
        _id: employeeId,
        isActive: { $ne: false },
        isVerified: true,
      })
        .select("department name email"),
    ]);
    if (!complaint) return res.status(404).json({ message: "Complaint not found" });
    if (!employee) return res.status(404).json({ message: "Active employee not found" });
    if (
      complaint.routingDepartments?.length &&
      !complaint.routingDepartments.includes(employee.department)
    ) {
      return res.status(400).json({
        message: "Employee department is not routed for this complaint",
      });
    }
    if (["Resolved", "Rejected"].includes(complaint.status)) {
      return res.status(409).json({ message: "Closed complaints cannot be assigned" });
    }

    const previousEmployeeId = complaint.assignedTo;
    complaint.assignedTo = employee._id;
    complaint.status = "Assigned";
    complaint.assignmentHistory.push({
      employeeId: employee._id,
      assignedBy: req.user.userId,
    });
    complaint.statusHistory.push({
      status: "Assigned",
      changedBy: req.user.userId,
      changedByModel: "Admin",
      note: previousEmployeeId ? "Complaint reassigned by admin" : "Complaint assigned by admin",
    });
    await complaint.save();

    const populated = await Issue.findById(complaint._id)
      .populate("userId", "name email")
      .populate("assignedTo", "name department")
      .lean();
    await recordActivity(
      req.user.userId,
      previousEmployeeId ? "Reassigned complaint" : "Assigned complaint",
      "Complaint",
      complaint._id,
      `Assigned to employee ${employee._id}`
    );
    emitIssueEvent("issueAssigned", populated, { message: "Complaint assigned", assignedTo: employee._id });
    const employeeNotification = await sendEmail({
      to: employee.email,
      subject: "A FixNear complaint has been assigned to you",
      html: `<p>Hello ${escapeAnnouncementHtml(employee.name)},</p><p>Complaint <strong>${complaint._id}</strong> has been assigned to you for review.</p><p>Please sign in to FixNear to view the complaint details.</p>`,
      event: "Complaint assigned to employee",
      relatedIssue: complaint._id,
      initiatedBy: req.user.userId,
    });
    return res.status(200).json({
      message: "Complaint assigned",
      complaint: populated,
      employeeNotified: employeeNotification.success,
      ...(employeeNotification.error
        ? { notificationError: employeeNotification.error }
        : {}),
    });
  } catch (error) {
    return next(error);
  }
};

const escalateAdminComplaint = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.complaintId)) {
      return res.status(400).json({ message: "Invalid complaint ID" });
    }
    const complaint = await Issue.findById(req.params.complaintId);
    if (!complaint) return res.status(404).json({ message: "Complaint not found" });
    if (["Resolved", "Rejected"].includes(complaint.status)) {
      return res.status(409).json({ message: "Closed complaints cannot be escalated" });
    }
    complaint.escalatedAt = new Date();
    complaint.priority = "Critical";
    await complaint.save();
    await recordActivity(
      req.user.userId,
      "Escalated complaint",
      "Complaint",
      complaint._id,
      req.body.note || "Complaint escalated by admin"
    );
    emitIssueEvent("issueStatusChanged", complaint, { message: "Complaint escalated" });
    return res.status(200).json({ message: "Complaint escalated", complaint });
  } catch (error) {
    return next(error);
  }
};

const reopenAdminComplaint = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.complaintId)) {
      return res.status(400).json({ message: "Invalid complaint ID" });
    }
    const complaint = await Issue.findOne({
      _id: req.params.complaintId,
      status: "Resolved",
    });
    if (!complaint) {
      return res.status(404).json({ message: "Resolved complaint not found" });
    }
    complaint.status = "Pending";
    complaint.resolvedAt = null;
    complaint.statusHistory.push({
      status: "Pending",
      changedBy: req.user.userId,
      changedByModel: "Admin",
      note: typeof req.body.note === "string" ? req.body.note.trim() : "Reopened by admin",
    });
    await complaint.save();
    await recordActivity(
      req.user.userId,
      "Reopened complaint",
      "Complaint",
      complaint._id,
      req.body.note || "Resolved complaint reopened"
    );
    emitIssueEvent("issueStatusChanged", complaint, { message: "Complaint reopened" });
    return res.status(200).json({ message: "Complaint reopened", complaint });
  } catch (error) {
    return next(error);
  }
};

const getAdminUsers = async (req, res, next) => {
  try {
    const { page, limit, skip } = pageOptions(req.query);
    const query = {};
    if (req.query.district) query.district = new RegExp(safeRegex(req.query.district), "i");
    if (req.query.isBlocked === "true") query.isBlocked = true;
    if (req.query.isBlocked === "false") query.isBlocked = { $ne: true };
    if (req.query.search) {
      const expression = new RegExp(safeRegex(String(req.query.search).trim()), "i");
      query.$or = [{ name: expression }, { email: expression }];
      if (/^\d+$/.test(req.query.search)) query.$or.push({ phone: Number(req.query.search) });
    }
    const [total, users] = await Promise.all([
      User.countDocuments(query),
      User.find(query)
        .select("-password -idproof")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);
    return res.status(200).json({
      users,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return next(error);
  }
};

const updateAdminUser = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    const updates = {};
    if (req.body.isBlocked !== undefined) {
      if (typeof req.body.isBlocked !== "boolean") {
        return res.status(400).json({ message: "isBlocked must be true or false" });
      }
      updates.isBlocked = req.body.isBlocked;
    }
    if (req.body.isVerified !== undefined) {
      if (typeof req.body.isVerified !== "boolean") {
        return res.status(400).json({ message: "isVerified must be true or false" });
      }
      updates.isVerified = req.body.isVerified;
    }
    if (!Object.keys(updates).length) {
      return res.status(400).json({ message: "No supported user changes supplied" });
    }
    const user = await User.findByIdAndUpdate(
      req.params.userId,
      { $set: updates },
      { new: true, runValidators: true }
    ).select("-password -idproof");
    if (!user) return res.status(404).json({ message: "User not found" });
    await recordActivity(
      req.user.userId,
      "Updated citizen account",
      "User",
      user._id,
      Object.entries(updates).map(([key, value]) => `${key}=${value}`).join(", ")
    );
    return res.status(200).json({ message: "Citizen account updated", user });
  } catch (error) {
    return next(error);
  }
};

const getAdminUserComplaints = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    const [user, complaints] = await Promise.all([
      User.findById(req.params.userId).select("name email district"),
      Issue.find({ userId: req.params.userId })
        .populate("assignedTo", "name department")
        .sort({ createdAt: -1 })
        .lean(),
    ]);
    if (!user) return res.status(404).json({ message: "User not found" });
    return res.status(200).json({ user, complaints });
  } catch (error) {
    return next(error);
  }
};

const getAdminUser = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    const user = await User.findById(req.params.userId)
      .select("-password")
      .lean();
    if (!user) return res.status(404).json({ message: "User not found" });
    return res.status(200).json({ user });
  } catch (error) {
    return next(error);
  }
};

const getAdminEmployees = async (req, res, next) => {
  try {
    const { page, limit, skip } = pageOptions(req.query);
    const query = {};
    if (req.query.department) query.department = req.query.department;
    if (req.query.district) query.district = new RegExp(safeRegex(req.query.district), "i");
    if (req.query.isActive === "true") query.isActive = { $ne: false };
    if (req.query.isActive === "false") query.isActive = false;
    if (req.query.isVerified === "true") query.isVerified = true;
    if (req.query.isVerified === "false") query.isVerified = false;
    if (req.query.search) {
      const expression = new RegExp(safeRegex(String(req.query.search).trim()), "i");
      query.$or = [
        { name: expression },
        { email: expression },
        { employeeId: expression },
        { phone: expression },
      ];
    }
    const [total, employees, performance, verificationSummary] = await Promise.all([
      GovernmentEmployee.countDocuments(query),
      GovernmentEmployee.find(query)
        .select("-password")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Issue.aggregate([
        { $match: { assignedTo: { $ne: null } } },
        {
          $group: {
            _id: "$assignedTo",
            assigned: { $sum: 1 },
            resolved: {
              $sum: { $cond: [{ $eq: ["$status", "Resolved"] }, 1, 0] },
            },
            averageResolutionMs: {
              $avg: {
                $cond: [
                  {
                    $and: [
                      { $eq: ["$status", "Resolved"] },
                      { $ne: ["$resolvedAt", null] },
                    ],
                  },
                  { $subtract: ["$resolvedAt", "$createdAt"] },
                  null,
                ],
              },
            },
          },
        },
      ]),
      GovernmentEmployee.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            verified: {
              $sum: { $cond: [{ $eq: ["$isVerified", true] }, 1, 0] },
            },
            unverified: {
              $sum: { $cond: [{ $ne: ["$isVerified", true] }, 1, 0] },
            },
          },
        },
      ]),
    ]);
    const performanceByEmployee = new Map(
      performance.map(({ _id, ...stats }) => [String(_id), stats])
    );
    return res.status(200).json({
      employees: employees.map((employee) => ({
        ...employee,
        performance: performanceByEmployee.get(String(employee._id)) || {
          assigned: 0,
          resolved: 0,
          averageResolutionMs: null,
        },
      })),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      departments: DEPARTMENTS,
      verificationSummary: verificationSummary[0] || {
        total: 0,
        verified: 0,
        unverified: 0,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const updateAdminEmployee = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.employeeId)) {
      return res.status(400).json({ message: "Invalid employee ID" });
    }
    const allowedFields = [
      "name",
      "email",
      "phone",
      "employeeId",
      "department",
      "designation",
      "office",
      "serviceArea",
      "district",
      "isVerified",
      "isActive",
    ];
    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }
    if (
      updates.department !== undefined &&
      !DEPARTMENTS.includes(updates.department)
    ) {
      return res.status(400).json({ message: "Select a valid department" });
    }
    if (
      updates.email !== undefined &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(updates.email).trim())
    ) {
      return res.status(400).json({ message: "Enter a valid employee email" });
    }
    if (
      updates.phone !== undefined &&
      !/^[6-9][0-9]{9}$/.test(String(updates.phone))
    ) {
      return res.status(400).json({ message: "Enter a valid employee phone number" });
    }
    if (updates.email !== undefined) {
      updates.email = String(updates.email).trim().toLowerCase();
    }
    if (
      ["isVerified", "isActive"].some(
        (field) => updates[field] !== undefined && typeof updates[field] !== "boolean"
      )
    ) {
      return res.status(400).json({ message: "Employee status flags must be true or false" });
    }
    if (!Object.keys(updates).length) {
      return res.status(400).json({ message: "No supported employee changes supplied" });
    }
    const employee = await GovernmentEmployee.findByIdAndUpdate(
      req.params.employeeId,
      { $set: updates },
      { new: true, runValidators: true }
    ).select("-password");
    if (!employee) return res.status(404).json({ message: "Employee not found" });
    await recordActivity(
      req.user.userId,
      "Updated government employee",
      "GovernmentEmployee",
      employee._id,
      Object.keys(updates).join(", ")
    );
    return res.status(200).json({ message: "Employee updated", employee });
  } catch (error) {
    return next(error);
  }
};

const createAdminEmployee = async (req, res, next) => {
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
      district = "",
      password,
    } = req.body;
    if (
      !name ||
      !email ||
      !phone ||
      !employeeId ||
      !department ||
      !designation ||
      !office ||
      !serviceArea ||
      !password ||
      !req.file
    ) {
      return res.status(400).json({
        message: "All employee fields, password, and ID proof are required",
      });
    }
    if (!DEPARTMENTS.includes(department)) {
      return res.status(400).json({ message: "Select a valid department" });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
      return res.status(400).json({ message: "Enter a valid email address" });
    }
    if (!/^[6-9][0-9]{9}$/.test(String(phone))) {
      return res.status(400).json({ message: "Enter a valid 10-digit phone number" });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedEmployeeId = String(employeeId).trim();
    const duplicate = await GovernmentEmployee.findOne({
      $or: [
        { email: normalizedEmail },
        { phone: String(phone) },
        { employeeId: normalizedEmployeeId },
      ],
    }).select("email phone employeeId");
    if (duplicate) {
      return res.status(409).json({ message: "Email, phone, or employee ID already exists" });
    }

    const employee = await GovernmentEmployee.create({
      name: String(name).trim(),
      email: normalizedEmail,
      phone: String(phone),
      employeeId: normalizedEmployeeId,
      department,
      designation: String(designation).trim(),
      office: String(office).trim(),
      serviceArea: String(serviceArea).trim(),
      district: String(district).trim(),
      idproof: req.file.filename,
      password: await bcrypt.hash(password, 10),
      isVerified: true,
      isActive: true,
    });
    await recordActivity(
      req.user.userId,
      "Added government employee",
      "GovernmentEmployee",
      employee._id,
      `${employee.name} · ${employee.department}`
    );
    const safeEmployee = employee.toObject();
    delete safeEmployee.password;
    return res.status(201).json({
      message: "Government employee created",
      employee: safeEmployee,
    });
  } catch (error) {
    return next(error);
  }
};

const getAdminActivity = async (req, res, next) => {
  try {
    const { page, limit, skip } = pageOptions(req.query);
    const query = {};
    if (req.query.entityType) query.entityType = req.query.entityType;
    const [total, activities] = await Promise.all([
      AdminActivity.countDocuments(query),
      AdminActivity.find(query)
        .populate("adminId", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);
    return res.status(200).json({
      activities,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return next(error);
  }
};

const getAdminNotifications = async (req, res, next) => {
  try {
    const { page, limit, skip } = pageOptions(req.query);
    const query = {};
    if (["email", "whatsapp"].includes(req.query.channel)) {
      query.channel = req.query.channel;
    }
    if (["sent", "failed"].includes(req.query.status)) {
      query.status = req.query.status;
    }
    const [total, notifications] = await Promise.all([
      Notification.countDocuments(query),
      Notification.find(query)
        .populate("initiatedBy", "name")
        .populate("relatedIssue", "title status")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);
    return res.status(200).json({
      notifications,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return next(error);
  }
};

const csvValue = (value) => {
  const text = String(value ?? "");
  const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
};

const getAdminReports = async (req, res, next) => {
  try {
    const query = {};
    if (req.query.from || req.query.to) {
      const dateRange = {};
      if (req.query.from) {
        const from = new Date(req.query.from);
        if (Number.isNaN(from.getTime())) {
          return res.status(400).json({ message: "Invalid report start date" });
        }
        dateRange.$gte = from;
      }
      if (req.query.to) {
        const to = new Date(req.query.to);
        if (Number.isNaN(to.getTime())) {
          return res.status(400).json({ message: "Invalid report end date" });
        }
        to.setHours(23, 59, 59, 999);
        dateRange.$lte = to;
      }
      query.createdAt = dateRange;
    }
    if (req.query.status) query.status = req.query.status;
    if (req.query.department) query.routingDepartments = req.query.department;
    if (req.query.district) {
      const matchingUsers = await User.find({
        district: new RegExp(`^${safeRegex(String(req.query.district))}$`, "i"),
      }).select("_id");
      query.userId = { $in: matchingUsers.map(({ _id }) => _id) };
    }

    const complaints = await Issue.find(query)
      .select(
        "title category routingDepartments address status severity priority createdAt resolvedAt assignedTo userId"
      )
      .populate("userId", "name district")
      .populate("assignedTo", "name department employeeId")
      .sort({ createdAt: -1 })
      .limit(5000)
      .lean();
    const resolved = complaints.filter((item) => item.status === "Resolved");
    const resolutionTimes = resolved
      .filter((item) => item.resolvedAt && item.createdAt)
      .map((item) => item.resolvedAt.getTime() - item.createdAt.getTime());
    const reportSummary = {
      total: complaints.length,
      resolved: resolved.length,
      resolutionPercentage: complaints.length
        ? Math.round((resolved.length / complaints.length) * 100)
        : 0,
      averageResolutionMs: resolutionTimes.length
        ? Math.round(
            resolutionTimes.reduce((total, duration) => total + duration, 0) /
              resolutionTimes.length
          )
        : null,
      capped: complaints.length === 5000,
    };

    if (req.query.format === "csv") {
      const headers = [
        "Complaint ID",
        "Title",
        "Category",
        "Department",
        "District",
        "Citizen",
        "Status",
        "Severity",
        "Priority",
        "Assigned employee",
        "Reported at",
        "Resolved at",
      ];
      const rows = complaints.map((item) => [
        item._id,
        item.title,
        item.category,
        (item.routingDepartments || []).join("; "),
        item.userId?.district,
        item.userId?.name,
        item.status,
        item.severity,
        item.priority || item.severity,
        item.assignedTo?.name,
        item.createdAt?.toISOString(),
        item.resolvedAt?.toISOString(),
      ]);
      const csv = [headers, ...rows]
        .map((row) => row.map(csvValue).join(","))
        .join("\r\n");
      res.set("Content-Type", "text/csv; charset=utf-8");
      res.set("Content-Disposition", 'attachment; filename="fixnear-complaint-report.csv"');
      return res.status(200).send(`\uFEFF${csv}`);
    }

    return res.status(200).json({ summary: reportSummary, complaints });
  } catch (error) {
    return next(error);
  }
};

const escapeAnnouncementHtml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const getAdminProfile = async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.user.userId).select(
      "name email phone role"
    );
    if (!admin) {
      return res.status(404).json({ message: "Admin account not found" });
    }
    return res.status(200).json(admin);
  } catch (error) {
    return next(error);
  }
};

const updateAdminProfile = async (req, res, next) => {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const phone = typeof req.body.phone === "string" ? req.body.phone.trim() : "";
    const email =
      typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    if (!name || !phone || !email) {
      return res.status(400).json({
        message: "Name, email, and phone are required.",
      });
    }
    if (!/^[a-zA-Z\s]+$/.test(name)) {
      return res.status(400).json({ message: "Enter a valid name." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }
    if (!/^[6-9][0-9]{9}$/.test(phone)) {
      return res.status(400).json({
        message: "Enter a valid 10-digit phone number.",
      });
    }

    const emailInUse = await Admin.findOne({
      email,
      _id: { $ne: req.user.userId },
    }).select("_id");
    if (emailInUse) {
      return res.status(409).json({ message: "Email already belongs to another account." });
    }

    const phoneInUse = await Admin.findOne({
      phone,
      _id: { $ne: req.user.userId },
    }).select("_id");
    if (phoneInUse) {
      return res.status(409).json({ message: "Phone number already belongs to another account." });
    }

    const admin = await Admin.findByIdAndUpdate(
      req.user.userId,
      { $set: { name, email, phone } },
      { new: true, runValidators: true }
    ).select("name email phone role");
    if (!admin) {
      return res.status(404).json({ message: "Admin account not found" });
    }

    return res.status(200).json({
      message: "Profile updated successfully.",
      admin,
    });
  } catch (error) {
    return next(error);
  }
};

const changeAdminPassword = async (req, res, next) => {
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
      return res.status(400).json({ message: "Complete all password fields." });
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

    const admin = await Admin.findById(req.user.userId);
    if (!admin) {
      return res.status(404).json({ message: "Admin account not found" });
    }
    const passwordMatches = await bcrypt.compare(
      currentPassword,
      admin.password
    );
    if (!passwordMatches) {
      return res.status(400).json({ message: "Current password is incorrect." });
    }

    admin.password = await bcrypt.hash(newPassword, 10);
    await admin.save();
    return res.status(200).json({ message: "Password updated successfully." });
  } catch (error) {
    return next(error);
  }
};

const sendAdminAnnouncement = async (req, res, next) => {
  try {
    const { audience, subject, message } = req.body;
    if (!["citizens", "employees", "all"].includes(audience)) {
      return res.status(400).json({ message: "Choose citizens, employees, or all" });
    }
    if (
      typeof subject !== "string" ||
      subject.trim().length < 3 ||
      subject.trim().length > 150 ||
      typeof message !== "string" ||
      message.trim().length < 5 ||
      message.trim().length > 2000
    ) {
      return res.status(400).json({
        message: "Subject must be 3-150 characters and message 5-2000 characters",
      });
    }

    const recipientQueries = [];
    if (audience === "citizens" || audience === "all") {
      recipientQueries.push(
        User.find({ isBlocked: { $ne: true } }).select("email").lean()
      );
    }
    if (audience === "employees" || audience === "all") {
      recipientQueries.push(
        GovernmentEmployee.find({ isActive: { $ne: false } })
          .select("email")
          .lean()
      );
    }
    const recipientGroups = await Promise.all(recipientQueries);
    const recipients = recipientGroups.flat();
    if (recipients.length > 1000) {
      return res.status(413).json({
        message: "This announcement exceeds the 1000-recipient limit; narrow the audience first",
      });
    }
    if (!recipients.length) {
      return res.status(200).json({
        message: "No eligible recipients were found",
        attempted: 0,
        sent: 0,
        failed: 0,
      });
    }

    const html = `<div style="font-family:Arial,sans-serif;line-height:1.6"><h2>FixNear Announcement</h2><p>${escapeAnnouncementHtml(
      message.trim()
    ).replace(/\r?\n/g, "<br>")}</p><p>FixNear Support Team</p></div>`;
    let sent = 0;
    let failed = 0;
    for (let index = 0; index < recipients.length; index += 5) {
      const batch = recipients.slice(index, index + 5);
      const results = await Promise.all(
        batch.map(({ email }) =>
          sendEmail({
            to: email,
            subject: subject.trim(),
            html,
            event: `Admin announcement: ${audience}`,
            initiatedBy: req.user.userId,
          })
        )
      );
      sent += results.filter((result) => result.success).length;
      failed += results.filter((result) => !result.success).length;
    }

    await recordActivity(
      req.user.userId,
      "Sent email announcement",
      "Admin",
      req.user.userId,
      `Audience: ${audience}; sent: ${sent}; failed: ${failed}`
    );
    return res.status(200).json({
      message: "Announcement send completed",
      attempted: recipients.length,
      sent,
      failed,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getAdminProfile,
  updateAdminProfile,
  changeAdminPassword,
  getAdminComplaints,
  getAdminComplaint,
  updateAdminComplaint,
  assignAdminComplaint,
  escalateAdminComplaint,
  reopenAdminComplaint,
  getAdminUsers,
  updateAdminUser,
  getAdminUser,
  getAdminUserComplaints,
  getAdminEmployees,
  createAdminEmployee,
  updateAdminEmployee,
  getAdminActivity,
  getAdminNotifications,
  sendAdminAnnouncement,
  getAdminReports,
};
