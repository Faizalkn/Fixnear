import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useEffect } from "react";

import Register from "./components/userRegistration";
import EmployeRegistraion from "./components/EmployeRegistraion";
import Login from "./components/Login";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./components";
import Userhome from "./pages/user/Userhome";
import EmployeeHome from "./pages/employee/Employeehome";
import EmployeeIssues from "./pages/employee/EmployeeIssues";
import EmployeeProfile from "./pages/employee/EmployeeProfile";
import AdminHome from "./pages/admin/Adminhome";
import ReportIssue from "./pages/user/ReportIssue";
import MyIssues from "./pages/user/MyIssues";
import Advertisements from "./pages/user/Advertisements";
import MyProfile from "./pages/user/myprofile";
import CompleteProfile from "./pages/user/CompleteProfile";

const pageTitles = {
  "/": "Home",
  "/register": "Create Account",
  "/govempreg": "Employee Registration",
  "/login": "Sign In",
  "/advertisements": "Advertisements",
  "/donation": "Advertisements",
  "/report-issue": "Report an Issue",
  "/my-issues": "My Issues",
  "/profile": "My Profile",
  "/complete-profile": "Complete Your Profile",
  "/user/home": "Citizen Dashboard",
  "/employee/home": "Employee Dashboard",
  "/employee/assigned": "Assigned Issues",
  "/employee/unassigned": "Unassigned Issues",
  "/employee/profile": "Employee Profile",
  "/admin/home": "Admin Dashboard",
  "/admin/users": "Citizen Management",
  "/admin/employees": "Employee Management",
  "/admin/map": "Complaint Map",
  "/admin/complaints": "Complaint Management",
  "/admin/recent": "Recent Complaints",
  "/admin/reports": "Reports & Analytics",
  "/admin/notifications": "Notifications",
  "/admin/activity": "Recent Activity",
  "/admin/profile": "Admin Profile",
};

function App() {
  const { pathname } = useLocation();

  useEffect(() => {
    const pageTitle =
      pageTitles[pathname] ||
      (pathname.startsWith("/admin/") ? "Admin Dashboard" : "Page Not Found");

    document.title = `FixNear | ${pageTitle}`;
  }, [pathname]);

  return (
    <Routes>
      {/* Public routes */}
      <Route
        path="/advertisements"
        element={
          <ProtectedRoute allowedRoles={["USER"]}>
            <Advertisements />
          </ProtectedRoute>
        }
      />
      <Route path="/donation" element={<Navigate to="/advertisements" replace />} />
      <Route
        path="/report-issue"
        element={
          <ProtectedRoute allowedRoles={["USER"]}>
            <ReportIssue />
          </ProtectedRoute>
        }
      />
      <Route
        path="/my-issues"
        element={
          <ProtectedRoute allowedRoles={["USER"]}>
            <MyIssues />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute allowedRoles={["USER"]}>
            <MyProfile />
          </ProtectedRoute>
        }
      />
      <Route
        path="/complete-profile"
        element={
          <ProtectedRoute allowedRoles={["USER"]}>
            <CompleteProfile />
          </ProtectedRoute>
        }
      />
      <Route
        path="/user/home"
        element={
          <ProtectedRoute allowedRoles={["USER"]}>
            <Userhome />
          </ProtectedRoute>
        }
      />
      <Route
        path="/employee/home"
        element={
          <ProtectedRoute allowedRoles={["GOVERNMENT_EMPLOYEE"]}>
            <EmployeeHome />
          </ProtectedRoute>
        }
      />
      <Route
        path="/employee/assigned"
        element={
          <ProtectedRoute allowedRoles={["GOVERNMENT_EMPLOYEE"]}>
            <EmployeeIssues mode="assigned" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/employee/unassigned"
        element={
          <ProtectedRoute allowedRoles={["GOVERNMENT_EMPLOYEE"]}>
            <EmployeeIssues mode="unassigned" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/employee/profile"
        element={
          <ProtectedRoute allowedRoles={["GOVERNMENT_EMPLOYEE"]}>
            <EmployeeProfile />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]}>
            <Navigate to="/admin/home" replace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/*"
        element={
          <ProtectedRoute allowedRoles={["ADMIN", "SUPER_ADMIN"]}>
            <AdminHome />
          </ProtectedRoute>
        }
      />
      <Route path="/" element={<Home />} />
      <Route path="/register" element={<Register />} />
      <Route path="/govempreg" element={<EmployeRegistraion />} />
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default App;
