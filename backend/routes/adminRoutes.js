const express = require("express");
const router = express.Router();
const adminController = require("../controller/adminController");
const { getAdminDashboard } = require("../controller/adminDashboardController");
const { DEPARTMENTS, getIssueRoutingMetadata } = require("../config/issueRouting");

router.get("/dashboard", getAdminDashboard);
router.get("/profile", adminController.getAdminProfile);
router.patch("/profile", adminController.updateAdminProfile);
router.patch("/profile/password", adminController.changeAdminPassword);
router.get("/activity", adminController.getAdminActivity);
router.get("/reports", adminController.getAdminReports);
router.get("/notifications", adminController.getAdminNotifications);
router.post("/notifications/announcements", adminController.sendAdminAnnouncement);

router.get("/complaints", adminController.getAdminComplaints);
router.get("/complaints/:complaintId", adminController.getAdminComplaint);
router.patch("/complaints/:complaintId", adminController.updateAdminComplaint);
router.post("/complaints/:complaintId/assign", adminController.assignAdminComplaint);
router.post("/complaints/:complaintId/escalate", adminController.escalateAdminComplaint);
router.post("/complaints/:complaintId/reopen", adminController.reopenAdminComplaint);

router.get("/users", adminController.getAdminUsers);
router.get("/users/:userId/complaints", adminController.getAdminUserComplaints);
router.get("/users/:userId", adminController.getAdminUser);
router.patch("/users/:userId", adminController.updateAdminUser);

router.get("/employees", adminController.getAdminEmployees);
router.post("/employees", require("../middleware/govEmpMulter").single("idproof"), adminController.createAdminEmployee);
router.patch("/employees/:employeeId", adminController.updateAdminEmployee);

router.get("/departments", (_req, res) =>
  res.status(200).json({ departments: DEPARTMENTS, ...getIssueRoutingMetadata() })
);

module.exports = router;
