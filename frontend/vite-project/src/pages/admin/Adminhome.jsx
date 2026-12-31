import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { apiClient } from "../../config";
import { disconnectSocket } from "../../socket";
import AdminComplaintMap from "./AdminComplaintMap";
import AdminComplaints from "./AdminComplaints";
import AdminEmployees from "./AdminEmployees";
import AdminNotifications from "./AdminNotifications";
import AdminReports from "./AdminReports";
import AdminUsers from "./AdminUsers";
import AdminProfile from "./adminprofile";
import "./AdminDashboard.css";

const navigationItems = [
  {
    to: "/admin/home",
    label: "Overview",
    icon: "fa-solid fa-chart-line",
    page: "overview",
  },
  {
    to: "/admin/users",
    label: "Citizens",
    icon: "fa-solid fa-users",
    page: "users",
  },
  {
    to: "/admin/employees",
    label: "Employees",
    icon: "fa-solid fa-user-shield",
    page: "employees",
  },
  {
    to: "/admin/map",
    label: "Complaint map",
    icon: "fa-solid fa-map-location-dot",
    page: "map",
  },
  {
    to: "/admin/complaints",
    label: "Complaints",
    icon: "fa-solid fa-clipboard-list",
    page: "complaints",
  },
  {
    to: "/admin/recent",
    label: "Recent complaints",
    icon: "fa-solid fa-clock",
    page: "recent",
  },
  {
    to: "/admin/reports",
    label: "Reports",
    icon: "fa-solid fa-clipboard-list",
    page: "reports",
  },
  {
    to: "/admin/notifications",
    label: "Notifications",
    icon: "fa-solid fa-bell",
    page: "notifications",
  },
  {
    to: "/admin/activity",
    label: "Activity",
    icon: "fa-solid fa-clock-rotate-left",
    page: "activity",
  },
  {
    to: "/admin/profile",
    label: "My profile",
    icon: "fa-solid fa-user",
    page: "profile",
  },
];

const pageDetails = {
  overview: {
    title: "Dashboard overview",
    description: "Platform totals and the current issue workload.",
  },
  complaints: {
    title: "Complaint management",
    description: "Search, review, assign, and update citizen complaints.",
  },
  recent: {
    title: "Recent complaints",
    description: "The latest issues submitted by citizens.",
  },
  map: {
    title: "Complaint map",
    description: "Explore complaint locations and nearby report concentrations.",
  },
  users: {
    title: "Citizen management",
    description: "Review citizen profiles and account access.",
  },
  employees: {
    title: "Employee management",
    description: "Manage government employee profiles and access.",
  },
  notifications: {
    title: "Notifications",
    description: "Review delivery status and send announcements.",
  },
  reports: {
    title: "Reports & analytics",
    description: "Filter complaint performance data and export reports.",
  },
  activity: {
    title: "Recent activity",
    description: "Review the latest actions performed by administrators.",
  },
  profile: {
    title: "Admin profile",
    description: "Update your account details and password.",
  },
};

const emptySummary = {
  totalUsers: 0,
  totalEmployees: 0,
  totalIssues: 0,
  pending: 0,
  inProgress: 0,
  resolved: 0,
  notResolved: 0,
  verified: 0,
  assigned: 0,
  rejected: 0,
  overdue: 0,
};

const formatDate = (value) =>
  new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));

const AdminHome = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const page =
    navigationItems.find((item) => item.to === location.pathname)?.page ||
    "overview";
  const currentPage = pageDetails[page];
  const [adminName, setAdminName] = useState(
    () => localStorage.getItem("name") || "Administrator"
  );
  const [adminRole, setAdminRole] = useState(() =>
    localStorage.getItem("role") === "SUPER_ADMIN"
      ? "Super administrator"
      : "Administrator"
  );
  const [currentDate] = useState(() => new Date());
  const [dashboard, setDashboard] = useState({
    summary: emptySummary,
    recentReports: [],
    activities: [],
    analytics: { monthly: [], departments: [], districts: [] },
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const handleLogout = async () => {
    setLogoutError("");
    setLoggingOut(true);

    try {
      await apiClient.post("/api/logout");
      localStorage.removeItem("accessToken");
      localStorage.removeItem("role");
      localStorage.removeItem("name");
      localStorage.removeItem("userId");
      disconnectSocket();
      navigate("/login", { replace: true });
    } catch (requestError) {
      setLogoutError(
        requestError.response?.data?.message ||
          "Unable to log out. Please try again."
      );
    } finally {
      setLoggingOut(false);
    }
  };

  useEffect(() => {
    let active = true;

    const fetchDashboard = async () => {
      try {
        const response = await apiClient.get("/api/admin/dashboard");
        if (active) setDashboard(response.data);
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Unable to load the admin dashboard."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchDashboard();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const syncAdminProfile = () => {
      setAdminName(localStorage.getItem("name") || "Administrator");
      setAdminRole(
        localStorage.getItem("role") === "SUPER_ADMIN"
          ? "Super administrator"
          : "Administrator"
      );
    };
    window.addEventListener("fixnear-admin-profile-updated", syncAdminProfile);
    return () =>
      window.removeEventListener(
        "fixnear-admin-profile-updated",
        syncAdminProfile
      );
  }, []);

  const { summary, recentReports, activities } = dashboard;
  const { analytics } = dashboard;
  const otherStatuses = Math.max(
    summary.totalIssues -
      summary.pending -
      summary.verified -
      summary.assigned -
      summary.inProgress -
      summary.resolved -
      summary.notResolved -
      summary.rejected,
    0
  );
  const statusSegments = [
    { label: "Pending", value: summary.pending, color: "#f59e0b" },
    { label: "Verified", value: summary.verified, color: "#8b5cf6" },
    { label: "Assigned", value: summary.assigned, color: "#06b6d4" },
    { label: "In progress", value: summary.inProgress, color: "#3b82f6" },
    { label: "Resolved", value: summary.resolved, color: "#10b981" },
    { label: "Not resolved", value: summary.notResolved, color: "#f97316" },
    { label: "Rejected", value: summary.rejected, color: "#ef4444" },
    { label: "Other statuses", value: otherStatuses, color: "#cbd5e1" },
  ];
  const statusTotal = statusSegments.reduce(
    (total, segment) => total + segment.value,
    0
  );
  let segmentStart = 0;
  const statusGradient = statusSegments
    .map((segment) => {
      const start = segmentStart;
      segmentStart += statusTotal ? (segment.value / statusTotal) * 100 : 0;
      return `${segment.color} ${start}% ${segmentStart}%`;
    })
    .join(", ");

  const stats = [
    {
      label: "Registered users",
      value: summary.totalUsers,
      icon: "fa-solid fa-users",
      tone: "blue",
      note: "Citizen accounts",
    },
    {
      label: "Government employees",
      value: summary.totalEmployees,
      icon: "fa-solid fa-user-shield",
      tone: "violet",
      note: "Employee accounts",
    },
    {
      label: "Reported issues",
      value: summary.totalIssues,
      icon: "fa-solid fa-triangle-exclamation",
      tone: "orange",
      note: "All-time reports",
    },
    {
      label: "Resolved issues",
      value: summary.resolved,
      icon: "fa-solid fa-circle-check",
      tone: "green",
      note: "Marked as resolved",
    },
    {
      label: "Pending complaints",
      value: summary.pending,
      icon: "fa-solid fa-hourglass-half",
      tone: "orange",
      note: "Awaiting review",
    },
    {
      label: "Verified complaints",
      value: summary.verified,
      icon: "fa-solid fa-circle-check",
      tone: "blue",
      note: "Verified reports",
    },
    {
      label: "Assigned complaints",
      value: summary.assigned,
      icon: "fa-solid fa-user-check",
      tone: "violet",
      note: "With an employee",
    },
    {
      label: "In progress",
      value: summary.inProgress,
      icon: "fa-solid fa-spinner",
      tone: "blue",
      note: "Being addressed",
    },
    {
      label: "Rejected complaints",
      value: summary.rejected,
      icon: "fa-solid fa-circle-xmark",
      tone: "orange",
      note: "Rejected reports",
    },
    {
      label: "Not resolved",
      value: summary.notResolved,
      icon: "fa-solid fa-circle-exclamation",
      tone: "orange",
      note: "Requires follow-up",
    },
    {
      label: "Overdue complaints",
      value: summary.overdue,
      icon: "fa-solid fa-triangle-exclamation",
      tone: "orange",
      note: `Older than ${dashboard.overdueDays || 7} days`,
    },
  ];

  return (
    <div className="admin-dashboard">
      <aside className="admin-sidebar">
        <Link className="admin-brand" to="/admin/home">
          <span className="admin-brand-mark">F</span>
          <span className="admin-brand-copy">
            <span className="admin-brand-name">
              Fix<span>near</span>
            </span>
            <small>ADMIN CONSOLE</small>
          </span>
        </Link>

        <p className="admin-nav-label">WORKSPACE</p>
        <nav className="admin-nav" aria-label="Admin dashboard navigation">
          {navigationItems.map((item) => (
            <NavLink
              className={({ isActive }) =>
                isActive ? "admin-nav-link active" : "admin-nav-link"
              }
              end
              key={item.to}
              to={item.to}
            >
              <i className={item.icon} aria-hidden="true" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <div className="admin-account">
            <div className="admin-profile">
              <Link
                className="admin-profile-avatar"
                to="/admin/profile"
                aria-label="Open admin profile"
              >
                {adminName.charAt(0).toUpperCase()}
              </Link>
              <Link
                className="admin-profile-copy"
                to="/admin/profile"
                aria-label="Open admin profile"
              >
                <strong>{adminName}</strong>
                <small>{adminRole}</small>
              </Link>
              <button
                type="button"
                className={`admin-profile-arrow ${accountMenuOpen ? "open" : ""}`}
                onClick={() => {
                  setAccountMenuOpen((isOpen) => !isOpen);
                  setLogoutError("");
                }}
                aria-label="Toggle admin account menu"
                aria-expanded={accountMenuOpen}
              >
                <span aria-hidden="true">›</span>
              </button>
            </div>
            {accountMenuOpen && (
              <div className="admin-account-menu">
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                >
                  {loggingOut ? "Logging out…" : "Log out"}
                </button>
                {logoutError && (
                  <p role="alert">{logoutError}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </aside>

      <main className="admin-main" id="overview">
        <header className="admin-topbar">
          <div className="admin-breadcrumb">
            <span>Workspace</span>
            <i className="fa-solid fa-chevron-right" aria-hidden="true" />
            <strong>{currentPage.title}</strong>
          </div>
          <div className="admin-user">
            <Link
              className="admin-user-avatar"
              to="/admin/profile"
              aria-label="Open admin profile"
            >
              {adminName.charAt(0).toUpperCase()}
            </Link>
            <Link
              className="admin-user-copy"
              to="/admin/profile"
              aria-label="Open admin profile"
            >
              <strong>{adminName}</strong>
              <small>{adminRole}</small>
            </Link>
          </div>
        </header>

        <div className="admin-content">
          <section className="admin-welcome">
            <div>
              <p className="admin-eyebrow">{page.toUpperCase()}</p>
              <h1>
                {page === "overview"
                  ? `Good to see you, ${adminName}`
                  : currentPage.title}
              </h1>
              <p>
                {page === "overview"
                  ? "Here’s what’s happening across your community today."
                  : currentPage.description}
              </p>
            </div>
            <div className="admin-date">
              <i className="fa-regular fa-calendar" aria-hidden="true" />
              {new Intl.DateTimeFormat("en", {
                weekday: "long",
                month: "long",
                day: "numeric",
              }).format(currentDate)}
            </div>
          </section>

          {page === "recent" && (
            <section className="admin-single-panel">
              <article className="admin-panel admin-reports-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h2>Recent complaints</h2>
                    <p>The latest issues submitted by citizens</p>
                  </div>
                  <span className="admin-count-badge">
                    {loading ? "…" : recentReports.length} latest
                  </span>
                </div>
                {loading ? (
                  <p className="admin-empty">Loading recent complaints…</p>
                ) : recentReports.length ? (
                  <div className="admin-table-wrap">
                    <table className="admin-reports-table">
                      <thead>
                        <tr>
                          <th>COMPLAINT</th>
                          <th>REPORTED BY</th>
                          <th>STATUS</th>
                          <th>DATE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentReports.map((report) => (
                          <tr key={report._id}>
                            <td>
                              <span className="admin-issue-avatar">
                                <i className="fa-solid fa-location-dot" aria-hidden="true" />
                              </span>
                              <span className="admin-issue-copy">
                                <strong>{report.title}</strong>
                                <small>{report.category} · {report.address}</small>
                              </span>
                            </td>
                            <td>{report.userId?.name || "Citizen"}</td>
                            <td>
                              <span className={`admin-status-badge ${report.status.toLowerCase().replaceAll(" ", "-")}`}>
                                {report.status}
                              </span>
                            </td>
                            <td>{formatDate(report.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="admin-empty">No complaints have been submitted yet.</p>
                )}
              </article>
            </section>
          )}

          {error && (
            <div className="admin-feedback" role="alert">
              <i className="fa-solid fa-circle-exclamation" aria-hidden="true" />
              {error}
            </div>
          )}

          {page === "complaints" && <AdminComplaints />}
          {page === "map" && <AdminComplaintMap />}
          {page === "users" && <AdminUsers />}
          {page === "employees" && <AdminEmployees />}
          {page === "notifications" && <AdminNotifications />}

          {page === "overview" && (
            <>
              <section className="admin-stats-grid" aria-label="Platform totals">
                {stats.map((stat) => (
                  <article className="admin-stat-card" key={stat.label}>
                    <div className="admin-stat-top">
                      <span className={`admin-stat-icon ${stat.tone}`}>
                        <i className={stat.icon} aria-hidden="true" />
                      </span>
                      <span className="admin-stat-trend">
                        <i className="fa-solid fa-arrow-up-right-dots" aria-hidden="true" />
                        Live
                      </span>
                    </div>
                    <p>{stat.label}</p>
                    <strong>{loading ? "—" : stat.value.toLocaleString()}</strong>
                    <small>{stat.note}</small>
                  </article>
                ))}
              </section>

              <section className="admin-overview-grid">
                <article className="admin-panel admin-status-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <h2>Issue status</h2>
                      <p>Breakdown of reported issues</p>
                    </div>
                    <span className="admin-heading-icon">
                      <i className="fa-solid fa-chart-pie" aria-hidden="true" />
                    </span>
                  </div>

                  <div className="admin-status-content">
                    <div
                      className="admin-donut"
                      style={{
                        background: `conic-gradient(${statusGradient})`,
                      }}
                      role="img"
                      aria-label={`${summary.pending} pending, ${summary.inProgress} in progress, ${summary.resolved} resolved`}
                    >
                      <div>
                        <strong>
                          {loading ? "—" : statusTotal.toLocaleString()}
                        </strong>
                        <span>tracked issues</span>
                      </div>
                    </div>
                    <div className="admin-status-legend">
                      {statusSegments.map((segment) => (
                        <div
                          className="admin-status-row"
                          key={segment.label}
                        >
                          <span>
                            <i style={{ backgroundColor: segment.color }} />
                            {segment.label}
                          </span>
                          <strong>
                            {loading ? "—" : segment.value.toLocaleString()}
                          </strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </article>

                <article className="admin-panel admin-quick-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <h2>At a glance</h2>
                      <p>Current issue workload</p>
                    </div>
                    <span className="admin-heading-icon">
                      <i className="fa-solid fa-bolt" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="admin-workload-list">
                    {statusSegments.map((segment) => {
                      const percentage = statusTotal
                        ? Math.round((segment.value / statusTotal) * 100)
                        : 0;
                      return (
                        <div
                          className="admin-workload-item"
                          key={segment.label}
                        >
                          <div className="admin-workload-label">
                            <span>{segment.label}</span>
                            <strong>
                              {loading ? "—" : segment.value}
                            </strong>
                          </div>
                          <div className="admin-progress-track">
                            <span
                              style={{
                                width: loading ? "0%" : `${percentage}%`,
                                backgroundColor: segment.color,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="admin-workload-footnote">
                    <i
                      className="fa-solid fa-circle-info"
                      aria-hidden="true"
                    />
                    Status counts reflect issues currently tracked in each
                    stage.
                  </p>
                </article>
              </section>

              <section className="admin-analytics-grid">
                <article className="admin-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <h2>Monthly complaints</h2>
                      <p>Reports received and resolved in the last 12 months</p>
                    </div>
                  </div>
                  {loading ? (
                    <p className="admin-empty">Loading monthly statistics…</p>
                  ) : analytics.monthly?.length ? (
                    <div className="admin-monthly-chart">
                      {analytics.monthly.map((month) => {
                        const max = Math.max(
                          ...analytics.monthly.map((entry) => entry.total),
                          1
                        );
                        return (
                          <div className="admin-month-column" key={`${month.year}-${month.month}`}>
                            <div className="admin-month-bars">
                              <span
                                className="admin-month-total"
                                style={{ height: `${Math.max((month.total / max) * 100, month.total ? 5 : 0)}%` }}
                                title={`${month.total} complaints`}
                              />
                              <span
                                className="admin-month-resolved"
                                style={{ height: `${Math.max((month.resolved / max) * 100, month.resolved ? 5 : 0)}%` }}
                                title={`${month.resolved} resolved`}
                              />
                            </div>
                            <small>{month.label}</small>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="admin-empty">No monthly complaint data available.</p>
                  )}
                  <div className="admin-chart-legend">
                    <span><i className="total" /> Complaints</span>
                    <span><i className="resolved" /> Resolved</span>
                  </div>
                </article>
                <article className="admin-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <h2>Department analytics</h2>
                      <p>Complaint routing volume</p>
                    </div>
                  </div>
                  {analytics.departments?.length ? (
                    <div className="admin-breakdown-list">
                      {analytics.departments.slice(0, 8).map((item) => (
                        <div key={item._id}>
                          <span>{item._id}</span>
                          <strong>{item.total}</strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="admin-empty">No department data available.</p>
                  )}
                </article>
                <article className="admin-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <h2>District analytics</h2>
                      <p>Complaint volume by citizen district</p>
                    </div>
                  </div>
                  {analytics.districts?.length ? (
                    <div className="admin-breakdown-list">
                      {analytics.districts.slice(0, 8).map((item) => (
                        <div key={item._id}>
                          <span>{item._id}</span>
                          <strong>{item.total}</strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="admin-empty">No district data available.</p>
                  )}
                </article>
              </section>
            </>
          )}

          {page === "reports" && <AdminReports />}
          {page === "profile" && <AdminProfile />}

          {page === "activity" && (
            <section className="admin-single-panel">
              <article className="admin-panel admin-activity-panel">
                <div className="admin-panel-heading">
                  <div>
                    <h2>Recent activity</h2>
                    <p>Latest actions performed by administrators</p>
                  </div>
                  <span className="admin-heading-icon">
                    <i
                      className="fa-solid fa-clock-rotate-left"
                      aria-hidden="true"
                    />
                  </span>
                </div>

                {loading ? (
                  <p className="admin-empty">Loading activity…</p>
                ) : activities.length ? (
                  <div className="admin-activity-list">
                    {activities.map((activity) => (
                      <div className="admin-activity-item" key={activity._id}>
                        <span className="admin-activity-dot" />
                        <div>
                          <p>
                            <strong>
                              {activity.adminId?.name || "Administrator"}
                            </strong>{" "}
                            {activity.action}
                          </p>
                          <span>{activity.details || activity.entityType}</span>
                          <small>{formatDate(activity.createdAt)}</small>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="admin-empty">
                    There is no recent activity yet.
                  </p>
                )}
              </article>
            </section>
          )}
        </div>
      </main>
    </div>
  );
};

export default AdminHome;
