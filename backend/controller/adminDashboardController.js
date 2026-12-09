const User = require("../models/userModel");
const GovernmentEmployee = require("../models/govEmployeeModel");
const Issue = require("../models/issueReport");

const getAdminDashboard = async (_req, res, next) => {
  try {
    const [
      totalUsers,
      totalEmployees,
      totalIssues,
      pending,
      inProgress,
      resolved,
      recentReports,
    ] = await Promise.all([
      User.countDocuments(),
      GovernmentEmployee.countDocuments(),
      Issue.countDocuments(),
      Issue.countDocuments({ status: "Pending" }),
      Issue.countDocuments({ status: "In Progress" }),
      Issue.countDocuments({ status: "Resolved" }),
      Issue.find()
        .select("title category address status createdAt userId")
        .populate("userId", "name")
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
    ]);

    return res.status(200).json({
      summary: {
        totalUsers,
        totalEmployees,
        totalIssues,
        pending,
        inProgress,
        resolved,
      },
      recentReports,
      activities: recentReports.map((report) => ({
        _id: report._id,
        title: report.title,
        userId: report.userId,
        createdAt: report.createdAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getAdminDashboard };
