import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { apiClient } from "../../config";
import { disconnectSocket } from "../../socket";
import EmployeeAvatar from "./EmployeeAvatar";
import "./EmployeeDashboard.css";

const employeeNavigation = [
  { to: "/employee/home", icon: "fa-solid fa-house", label: "Dashboard" },
  {
    to: "/employee/assigned",
    icon: "fa-solid fa-clipboard-check",
    label: "Assigned Issues",
  },
  {
    to: "/employee/unassigned",
    icon: "fa-solid fa-inbox",
    label: "Unassigned Issues",
  },
];

const EmployeeLayout = ({ title, description, children }) => {
  const navigate = useNavigate();
  const [employeeName, setEmployeeName] = useState(
    () => localStorage.getItem("name") || "Employee"
  );
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    let active = true;
    const syncEmployeeName = () => {
      setEmployeeName(localStorage.getItem("name") || "Employee");
    };

    window.addEventListener("fixnear-employee-profile-updated", syncEmployeeName);

    apiClient
      .get("/api/employee/profile")
      .then((response) => {
        if (active && response.data.name) {
          localStorage.setItem("name", response.data.name);
          syncEmployeeName();
        }
      })
      .catch((error) => {
        if (active) {
          console.error("Unable to load employee profile:", error);
        }
      });

    return () => {
      active = false;
      window.removeEventListener(
        "fixnear-employee-profile-updated",
        syncEmployeeName
      );
    };
  }, []);

  const handleLogout = async () => {
    setLogoutError("");

    try {
      await apiClient.post("/api/logout");
      localStorage.removeItem("accessToken");
      localStorage.removeItem("role");
      localStorage.removeItem("name");
      localStorage.removeItem("userId");
      disconnectSocket();
      navigate("/login", { replace: true });
    } catch (error) {
      setLogoutError(
        error.response?.data?.message || "Unable to log out. Please try again."
      );
    }
  };

  return (
    <div className="employee-layout">
      <aside className="employee-sidebar">
        <div className="employee-sidebar-scroll">
          <NavLink to="/employee/home" className="employee-brand">
            <span className="employee-brand-icon">F</span>
            <span>FixNear</span>
          </NavLink>

          <p className="employee-menu-label">EMPLOYEE MENU</p>
          <nav className="employee-navigation">
            {employeeNavigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  isActive
                    ? "employee-nav-link active"
                    : "employee-nav-link"
                }
              >
                <i className={item.icon} aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="employee-sidebar-footer">
          <section className="employee-help-card">
            <h2>Need Help?</h2>
            <p>Contact your department administrator for support.</p>
          </section>

          <div className="employee-account">
            <div className="employee-account-row">
              <button
                type="button"
                className="employee-profile-link"
                onClick={() => navigate("/employee/profile")}
              >
                <EmployeeAvatar name={employeeName} />
                <span className="employee-profile-copy">
                  <strong>{employeeName}</strong>
                  <small>View profile</small>
                </span>
              </button>
              <button
                type="button"
                className={`employee-profile-arrow ${
                  accountMenuOpen ? "open" : ""
                }`}
                onClick={() => {
                  setAccountMenuOpen((isOpen) => !isOpen);
                  setLogoutError("");
                }}
                aria-label="Toggle employee account menu"
                aria-expanded={accountMenuOpen}
              >
                <span aria-hidden="true">›</span>
              </button>
            </div>

            {accountMenuOpen && (
              <div className="employee-account-menu">
                <button type="button" onClick={handleLogout}>
                  Log out
                </button>
                {logoutError && (
                  <p role="alert">{logoutError}</p>
                )}
              </div>
            )}
          </div>
          <p className="employee-sidebar-copyright">© 2026 FixNear</p>
        </div>
      </aside>

      <main className="employee-main">
        <header className="employee-topbar">
          <div>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          <button
            type="button"
            className="employee-top-profile"
            onClick={() => navigate("/employee/profile")}
          >
            <EmployeeAvatar name={employeeName} />
            <span>
              <strong>{employeeName}</strong>
              <small>Government employee</small>
            </span>
          </button>
        </header>
        <div className="employee-content">{children}</div>
      </main>
    </div>
  );
};

export default EmployeeLayout;
