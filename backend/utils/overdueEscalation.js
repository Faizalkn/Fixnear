const mongoose = require("mongoose");
const Issue = require("../models/issueReport");
const AdminActivity = require("../models/adminActivityModel");
const Admin = require("../models/adminModel");
const { sendEmail } = require("./emailService");

const getOverdueCutoff = () => {
  const days = Math.max(Number(process.env.OVERDUE_COMPLAINT_DAYS) || 7, 1);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  return cutoff;
};

const escalateOverdueComplaints = async () => {
  if (mongoose.connection.readyState !== 1) return;

  const now = new Date();
  const eligibleStatuses = [
    "Pending",
    "Verified",
    "Assigned",
    "In Progress",
    "Not Resolved",
  ];
  const result = await Issue.updateMany(
    {
      status: { $in: eligibleStatuses },
      escalatedAt: null,
      $or: [
        { dueAt: { $lt: now } },
        { dueAt: { $exists: false }, createdAt: { $lt: getOverdueCutoff() } },
      ],
    },
    {
      $set: {
        escalatedAt: now,
        priority: "Critical",
      },
    }
  );

  if (result.modifiedCount > 0) {
    await AdminActivity.create({
      action: "Automatically escalated overdue complaints",
      entityType: "Complaint",
      details: `${result.modifiedCount} overdue complaints escalated`,
    });

    const administrators = await Admin.find().select("email").lean();
    const alertResults = await Promise.all(
      administrators.map(({ email }) =>
        sendEmail({
          to: email,
          subject: "FixNear overdue complaint escalation",
          html: `<p>${result.modifiedCount} overdue complaints were automatically escalated and marked critical.</p>`,
          event: "Overdue complaint escalation alert",
        })
      )
    );
    const failedAlerts = alertResults.filter((item) => !item.success).length;
    if (failedAlerts) {
      console.error(
        `Overdue complaint escalation alert failed for ${failedAlerts} administrator(s)`
      );
    }
  }
};

const startOverdueEscalation = () => {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await escalateOverdueComplaints();
    } catch (error) {
      console.error("Automatic complaint escalation failed:", error.message);
    } finally {
      running = false;
    }
  };

  run();
  const timer = setInterval(run, 15 * 60 * 1000);
  timer.unref();
  return timer;
};

module.exports = { escalateOverdueComplaints, startOverdueEscalation };
