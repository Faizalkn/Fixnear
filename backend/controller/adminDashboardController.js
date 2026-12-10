const User = require("../models/userModel");
const GovernmentEmployee = require("../models/govEmployeeModel");
const Issue = require("../models/issueReport");
const AdminActivity = require("../models/adminActivityModel");

const getAdminDashboard = async (req, res, next) => {
  try {
    const now = new Date();
    const overdueDays = Math.max(
      Number(process.env.OVERDUE_COMPLAINT_DAYS) || 7,
      1
    );
    const overdueBefore = new Date(now);
    overdueBefore.setDate(overdueBefore.getDate() - overdueDays);
    const monthStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);

    const [
      totalUsers,
      totalEmployees,
      totalIssues,
      pending,
      verified,
      assigned,
      inProgress,
      resolved,
      notResolved,
      rejected,
      overdue,
      recentReports,
      monthly,
      departmentAnalytics,
      districtAnalytics,
      activities,
    ] = await Promise.all([
      User.countDocuments(),
      GovernmentEmployee.countDocuments(),
      Issue.countDocuments(),
      Issue.countDocuments({ status: "Pending" }),
      Issue.countDocuments({ status: "Verified" }),
      Issue.countDocuments({ status: "Assigned" }),
      Issue.countDocuments({ status: "In Progress" }),
      Issue.countDocuments({ status: "Resolved" }),
      Issue.countDocuments({ status: "Not Resolved" }),
      Issue.countDocuments({ status: "Rejected" }),
      Issue.countDocuments({
        status: { $nin: ["Resolved", "Rejected"] },
        $or: [
          { dueAt: { $lt: now } },
          {
            dueAt: { $exists: false },
            createdAt: { $lt: overdueBefore },
          },
        ],
      }),
      Issue.find()
        .select(
          "title category address status severity priority routingDepartments createdAt userId assignedTo"
        )
        .populate("userId", "name")
        .populate("assignedTo", "name department")
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      Issue.aggregate([
        { $match: { createdAt: { $gte: monthStart, $lte: now } } },
        {
          $group: {
            _id: {
              year: { $year: "$createdAt" },
              month: { $month: "$createdAt" },
            },
            total: { $sum: 1 },
            resolved: {
              $sum: { $cond: [{ $eq: ["$status", "Resolved"] }, 1, 0] },
            },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } },
      ]),
      Issue.aggregate([
        { $unwind: "$routingDepartments" },
        {
          $group: {
            _id: "$routingDepartments",
            total: { $sum: 1 },
            resolved: {
              $sum: { $cond: [{ $eq: ["$status", "Resolved"] }, 1, 0] },
            },
          },
        },
        { $sort: { total: -1, _id: 1 } },
      ]),
      Issue.aggregate([
        {
          $lookup: {
            from: User.collection.name,
            localField: "userId",
            foreignField: "_id",
            as: "citizen",
          },
        },
        { $unwind: "$citizen" },
        {
          $group: {
            _id: "$citizen.district",
            total: { $sum: 1 },
            resolved: {
              $sum: { $cond: [{ $eq: ["$status", "Resolved"] }, 1, 0] },
            },
          },
        },
        { $sort: { total: -1, _id: 1 } },
        { $limit: 20 },
      ]),
      AdminActivity.find()
        .populate("adminId", "name")
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);

    const monthlyByKey = new Map(
      monthly.map((item) => [
        `${item._id.year}-${item._id.month}`,
        item,
      ])
    );
    const monthlyStatistics = Array.from({ length: 12 }, (_, index) => {
      const month = new Date(now.getFullYear(), now.getMonth() - 11 + index, 1);
      const year = month.getFullYear();
      const monthNumber = month.getMonth() + 1;
      const record = monthlyByKey.get(`${year}-${monthNumber}`);
      return {
        year,
        month: monthNumber,
        label: new Intl.DateTimeFormat("en", { month: "short", year: "2-digit" }).format(month),
        total: record?.total || 0,
        resolved: record?.resolved || 0,
      };
    });

    return res.status(200).json({
      summary: {
        totalUsers,
        totalEmployees,
        totalIssues,
        pending,
        verified,
        assigned,
        inProgress,
        resolved,
        notResolved,
        rejected,
        overdue,
      },
      recentReports,
      activities,
      analytics: {
        monthly: monthlyStatistics,
        departments: departmentAnalytics,
        districts: districtAnalytics.filter((item) => item._id),
      },
      overdueDays,
      currentAdminId: req.user.userId,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getAdminDashboard };
