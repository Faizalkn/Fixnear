import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiClient } from "../../config";
import "./AdminDashboard.css";

const emptySummary = {
  totalUsers: 0,
  totalEmployees: 0,
  totalIssues: 0,
  pending: 0,
  inProgress: 0,
  resolved: 0,
};

const formatDate = (value) =>
  new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));

const AdminHome = () => {
  const navigate = useNavigate();
  const adminName = localStorage.getItem("name") || "Administrator";
  const adminRole =
    localStorage.getItem("role") === "SUPER_ADMIN"
      ? "Super administrator"
      : "Administrator";
  const [currentDate] = useState(() => new Date());
  const [dashboard, setDashboard] = useState({
    summary: emptySummary,
    recentReports: [],
    activities: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLogoutError("");
    setLoggingOut(true);

    try {
      await apiClient.post("/api/logout");
      localStorage.removeItem("accessToken");
      localStorage.removeItem("role");
      localStorage.removeItem("name");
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

  const { summary, recentReports, activities } = dashboard;
  const otherStatuses = Math.max(
    summary.totalIssues - summary.pending - summary.inProgress - summary.resolved,
    0
  );
  const statusSegments = [
    { label: "Pending", value: summary.pending, color: "#f59e0b" },
    { label: "In progress", value: summary.inProgress, color: "#3b82f6" },
    { label: "Resolved", value: summary.resolved, color: "#10b981" },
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
          <a className="admin-nav-link active" href="#overview">
            <i className="fa-solid fa-grid-2" aria-hidden="true" />
            Dashboard
          </a>
          <a className="admin-nav-link" href="#reports">
            <i className="fa-solid fa-clipboard-list" aria-hidden="true" />
            Recent reports
          </a>
          <a className="admin-nav-link" href="#activity">
            <i className="fa-solid fa-clock-rotate-left" aria-hidden="true" />
            Recent activity
          </a>
        </nav>

        <div className="admin-sidebar-footer">
          <div className="admin-profile">
            <span className="admin-profile-avatar" aria-hidden="true">
              {adminName.charAt(0).toUpperCase()}
            </span>
            <span className="admin-profile-copy">
              <strong>{adminName}</strong>
              <small>{adminRole}</small>
            </span>
            <button
              className="admin-logout-button"
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <i className="fa-solid fa-arrow-right-from-bracket" aria-hidden="true" />
              {loggingOut ? "Logging out…" : "Log out"}
            </button>
          </div>
          {logoutError && (
            <p className="admin-logout-error" role="alert">
              {logoutError}
            </p>
          )}
        </div>
      </aside>

      <main className="admin-main" id="overview">
        <header className="admin-topbar">
          <div className="admin-breadcrumb">
            <span>Workspace</span>
            <i className="fa-solid fa-chevron-right" aria-hidden="true" />
            <strong>Dashboard</strong>
          </div>
          <div className="admin-user">
            <span className="admin-user-avatar" aria-hidden="true">
              {adminName.charAt(0).toUpperCase()}
            </span>
            <span>
              <strong>{adminName}</strong>
              <small>{adminRole}</small>
            </span>
          </div>
        </header>

        <div className="admin-content">
          <section className="admin-welcome">
            <div>
              <p className="admin-eyebrow">OVERVIEW</p>
              <h1>Good to see you, {adminName}</h1>
              <p>Here’s what’s happening across your community today.</p>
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

          {error && (
            <div className="admin-feedback" role="alert">
              <i className="fa-solid fa-circle-exclamation" aria-hidden="true" />
              {error}
            </div>
          )}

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
                  style={{ background: `conic-gradient(${statusGradient})` }}
                  role="img"
                  aria-label={`${summary.pending} pending, ${summary.inProgress} in progress, ${summary.resolved} resolved`}
                >
                  <div>
                    <strong>{loading ? "—" : statusTotal.toLocaleString()}</strong>
                    <span>tracked issues</span>
                  </div>
                </div>
                <div className="admin-status-legend">
                  {statusSegments.map((segment) => (
                    <div className="admin-status-row" key={segment.label}>
                      <span>
                        <i style={{ backgroundColor: segment.color }} />
                        {segment.label}
                      </span>
                      <strong>{loading ? "—" : segment.value.toLocaleString()}</strong>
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
                    <div className="admin-workload-item" key={segment.label}>
                      <div className="admin-workload-label">
                        <span>{segment.label}</span>
                        <strong>{loading ? "—" : segment.value}</strong>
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
                <i className="fa-solid fa-circle-info" aria-hidden="true" />
                Status counts reflect issues currently tracked in each stage.
              </p>
            </article>
          </section>

          <section className="admin-lower-grid">
            <article className="admin-panel admin-reports-panel" id="reports">
              <div className="admin-panel-heading">
                <div>
                  <h2>Recent reports</h2>
                  <p>The latest issues submitted by citizens</p>
                </div>
                <span className="admin-count-badge">
                  {loading ? "…" : recentReports.length} latest
                </span>
              </div>

              {loading ? (
                <p className="admin-empty">Loading recent reports…</p>
              ) : recentReports.length ? (
                <div className="admin-table-wrap">
                  <table className="admin-reports-table">
                    <thead>
                      <tr>
                        <th>ISSUE</th>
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
                <p className="admin-empty">No reports have been submitted yet.</p>
              )}
            </article>

            <article className="admin-panel admin-activity-panel" id="activity">
              <div className="admin-panel-heading">
                <div>
                  <h2>Recent activity</h2>
                  <p>Latest community report submissions</p>
                </div>
                <span className="admin-heading-icon">
                  <i className="fa-solid fa-clock-rotate-left" aria-hidden="true" />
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
                          <strong>{activity.userId?.name || "A citizen"}</strong>
                          {" "}submitted a report
                        </p>
                        <span>{activity.title}</span>
                        <small>{formatDate(activity.createdAt)}</small>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="admin-empty">There is no recent activity yet.</p>
              )}
            </article>
          </section>
        </div>
      </main>
    </div>
  );
};

export default AdminHome;
