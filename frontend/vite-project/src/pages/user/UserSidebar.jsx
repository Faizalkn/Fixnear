
import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { apiClient } from "../../config";
import { disconnectSocket } from "../../socket";
import ProfileAvatar from "../../components/ProfileAvatar";
import "./Dashboard.css";

const navigationItems = [
  { to: "/user/home", icon: "fa-solid fa-house", label: "Dashboard" },
  {
    to: "/report-issue",
    icon: "fa-solid fa-circle-plus",
    label: "Report Issues",
  },
  { to: "/my-issues", icon: "fa-solid fa-list-check", label: "My Issues" },
  {
    to: "/advertisements",
    icon: "fa-solid fa-bullhorn",
    label: "Donation with Ads",
  },
];

const UserSidebar = () => {
  const navigate = useNavigate();

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [userName, setUserName] = useState(
    localStorage.getItem("name") || "User"
  );

  // Update username
  useEffect(() => {
    const updateName = () => {
      setUserName(localStorage.getItem("name") || "User");
    };

    window.addEventListener("fixnear-profile-updated", updateName);

    apiClient.get("/api/userprofile/name")
      .then((res) => {
        if (res.data.name) {
          localStorage.setItem("name", res.data.name);
          updateName();
        }
      })
      .catch((err) => console.log(err));

    return () => {
      window.removeEventListener("fixnear-profile-updated", updateName);
    };
  }, []);

  // Logout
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
        error.response?.data?.message || "Unable to log out."
      );
    }
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-scrollable">
        <div className="brand">
          <div className="brand-icon">F</div>
          <h2>FixNear</h2>
        </div>

        <p className="menu-label">MENU</p>

        <nav className="navigation">
          {navigationItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                isActive ? "nav-link active" : "nav-link"
              }
            >
              <i className={item.icon} aria-hidden="true" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="help-box">
          <h4>Need Help?</h4>
          <p>Contact our support team for assistance.</p>
          <p className="support-unavailable">
            Support contact will be available soon.
          </p>
        </div>
      </div>

      <div className="sidebar-bottom">
        <div className="sidebar-account">
          <div className="sidebar-profile-row">
            <button
              type="button"
              className="sidebar-profile-link"
              onClick={() => navigate("/profile")}
            >
              <ProfileAvatar name={userName} className="sidebar-avatar" />
              <span className="sidebar-profile-copy">
                <strong>{userName}</strong>
                <small>View profile</small>
              </span>
            </button>
            <button
              type="button"
              className={`sidebar-profile-arrow ${
                accountMenuOpen ? "open" : ""
              }`}
              onClick={() => setAccountMenuOpen(!accountMenuOpen)}
            >
              <span>›</span>
            </button>
          </div>
          {accountMenuOpen && (
            <div className="sidebar-account-menu">
              <button type="button" onClick={handleLogout}>
                Log out
              </button>
              {logoutError && (
                <p className="sidebar-logout-error">
                  {logoutError}
                </p>
              )}
            </div>
          )}
        </div>
        <p className="sidebar-footer">© 2026 FixNear</p>
      </div>
    </aside>
  );
};

export default UserSidebar;
