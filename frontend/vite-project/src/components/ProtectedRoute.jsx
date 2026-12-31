import React from "react";
import { Navigate, useLocation } from "react-router-dom";

const ProtectedRoute = ({ children, allowedRoles }) => {
    const token = localStorage.getItem("accessToken");
    const role = localStorage.getItem("role");
    const location = useLocation();
    const profileCompleted = localStorage.getItem("isProfileCompleted") !== "false";

    // Check whether logged in
    if (!token) {
        return <Navigate to="/login" replace />;
    }

    // Check whether role is authorized
    if (!allowedRoles.includes(role)) {
        return <Navigate to="/login" replace />;
    }

    if (
        role === "USER" &&
        !profileCompleted &&
        location.pathname !== "/complete-profile"
    ) {
        return <Navigate to="/complete-profile" replace />;
    }

    if (
        role === "USER" &&
        profileCompleted &&
        location.pathname === "/complete-profile"
    ) {
        return <Navigate to="/user/home" replace />;
    }

    return children;
};

export default ProtectedRoute;