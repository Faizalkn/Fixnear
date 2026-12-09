const mongoose = require("mongoose");
const Issue = require("../models/issueReport");
const GovernmentEmployee = require("../models/govEmployeeModel");
const {
  getCanonicalDepartment,
  getLegacyCategoriesForDepartment,
} = require("../config/issueRouting");

const getUnassignedFilter = (department) => ({
  assignedTo: null,
  status: { $in: ["Pending", "Verified"] },
  $or: [
    { routingDepartments: department },
    {
      category: { $in: getLegacyCategoriesForDepartment(department) },
      $or: [
        { routingDepartments: { $exists: false } },
        { routingDepartments: { $size: 0 } },
      ],
    },
  ],
});

const getEmployeeDepartment = async (employeeId) => {
  const employee = await GovernmentEmployee.findById(employeeId)
    .select("department")
    .lean();

  return employee
    ? {
        department:
          getCanonicalDepartment(employee.department) || employee.department,
      }
    : null;
};

const getEmployeeDashboard = async (req, res, next) => {
  try {
    const employeeId = req.user.userId;
    const employee = await getEmployeeDepartment(employeeId);
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    const [assigned, inProgress, resolved, unassigned] = await Promise.all([
      Issue.countDocuments({ assignedTo: employeeId }),
      Issue.countDocuments({ assignedTo: employeeId, status: "In Progress" }),
      Issue.countDocuments({ assignedTo: employeeId, status: "Resolved" }),
      Issue.countDocuments(getUnassignedFilter(employee.department)),
    ]);

    return res.status(200).json({
      summary: { assigned, inProgress, resolved, unassigned },
    });
  } catch (error) {
    return next(error);
  }
};

const getAssignedIssues = async (req, res, next) => {
  try {
    const issues = await Issue.find({ assignedTo: req.user.userId })
      .populate("userId", "name")
      .sort({ updatedAt: -1 });

    return res.status(200).json({ issues });
  } catch (error) {
    return next(error);
  }
};

const getUnassignedIssues = async (req, res, next) => {
  try {
    const employee = await getEmployeeDepartment(req.user.userId);
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    const issues = await Issue.find(getUnassignedFilter(employee.department))
      .populate("userId", "name")
      .sort({ createdAt: 1 });

    return res.status(200).json({ issues });
  } catch (error) {
    return next(error);
  }
};

const claimIssue = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.issueId)) {
      return res.status(400).json({ message: "Invalid issue ID" });
    }

    const employee = await getEmployeeDepartment(req.user.userId);
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    const issue = await Issue.findOneAndUpdate(
      {
        _id: req.params.issueId,
        ...getUnassignedFilter(employee.department),
      },
      {
        $set: {
          assignedTo: req.user.userId,
          status: "Assigned",
        },
      },
      { new: true, runValidators: true }
    ).populate("userId", "name");

    if (issue) {
      return res.status(200).json({
        message: "Issue assigned to you.",
        issue,
      });
    }

    const existingIssue = await Issue.findById(req.params.issueId).select(
      "_id"
    );

    if (!existingIssue) {
      return res.status(404).json({ message: "Issue not found" });
    }

    return res.status(409).json({
      message: "This issue is no longer available to claim.",
    });
  } catch (error) {
    return next(error);
  }
};

const unassignIssue = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.issueId)) {
      return res.status(400).json({ message: "Invalid issue ID" });
    }

    const issue = await Issue.findOneAndUpdate(
      {
        _id: req.params.issueId,
        assignedTo: req.user.userId,
        status: { $in: ["Assigned", "In Progress", "Not Resolved"] },
      },
      { $set: { assignedTo: null, status: "Pending" } },
      { new: true, runValidators: true }
    );

    if (issue) {
      return res.status(200).json({
        message: "Issue returned to the unassigned list.",
      });
    }

    const existingIssue = await Issue.findById(req.params.issueId).select("_id");
    if (!existingIssue) {
      return res.status(404).json({ message: "Issue not found" });
    }

    return res.status(409).json({
      message: "This issue can no longer be unassigned.",
    });
  } catch (error) {
    return next(error);
  }
};

const updateAssignedIssue = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.issueId)) {
      return res.status(400).json({ message: "Invalid issue ID" });
    }

    const { status, resolutionDescription = "" } = req.body;

    if (!["In Progress", "Resolved", "Not Resolved"].includes(status)) {
      return res.status(400).json({
        message: "Choose In Progress, Resolved, or Not Resolved.",
      });
    }

    if (typeof resolutionDescription !== "string") {
      return res.status(400).json({
        message: "Resolution details must be text.",
      });
    }

    const resolutionNote = resolutionDescription.trim();
    if (["Resolved", "Not Resolved"].includes(status) && !resolutionNote) {
      return res.status(400).json({
        message:
          status === "Resolved"
            ? "Add resolution details before resolving the issue."
            : "Add a remark explaining why the issue is not resolved.",
      });
    }

    const updates = {
      status,
      resolvedAt: status === "Resolved" ? new Date() : null,
    };

    if (["In Progress", "Resolved", "Not Resolved"].includes(status)) {
      updates.resolutionDescription = resolutionNote;
    }

    const issue = await Issue.findOneAndUpdate(
      {
        _id: req.params.issueId,
        assignedTo: req.user.userId,
        status: { $in: ["Assigned", "In Progress", "Not Resolved"] },
      },
      { $set: updates },
      { new: true, runValidators: true }
    ).populate("userId", "name");

    if (issue) {
      return res.status(200).json({
        message: "Issue updated successfully.",
        issue,
      });
    }

    const existingIssue = await Issue.findById(req.params.issueId).select(
      "assignedTo status"
    );

    if (!existingIssue) {
      return res.status(404).json({ message: "Issue not found" });
    }

    return res.status(409).json({
      message: "This issue is not assigned to you or can no longer be updated.",
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getEmployeeDashboard,
  getAssignedIssues,
  getUnassignedIssues,
  claimIssue,
  unassignIssue,
  updateAssignedIssue,
};
