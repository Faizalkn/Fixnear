import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiClient } from "../../config";
import EmployeeLayout from "./EmployeeLayout";

const initialSummary = {
  assigned: 0,
  inProgress: 0,
  resolved: 0,
  unassigned: 0,
};

const EmployeeHome = () => {
  const [summary, setSummary] = useState(initialSummary);
  const [recentIssues, setRecentIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const fetchDashboard = async () => {
      try {
        const [summaryResponse, issuesResponse] = await Promise.all([
          apiClient.get("/api/employee/dashboard"),
          apiClient.get("/api/employee/issues/assigned"),
        ]);

        if (active) {
          setSummary(summaryResponse.data.summary);
          setRecentIssues(issuesResponse.data.issues.slice(0, 5));
        }
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Unable to load the employee dashboard."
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

  const cards = [
    {
      label: "Assigned to me",
      value: summary.assigned,
      icon: "fa-solid fa-clipboard-check",
    },
    {
      label: "In progress",
      value: summary.inProgress,
      icon: "fa-solid fa-spinner",
    },
    {
      label: "Resolved",
      value: summary.resolved,
      icon: "fa-solid fa-circle-check",
    },
    {
      label: "Unassigned",
      value: summary.unassigned,
      icon: "fa-solid fa-inbox",
    },
  ];

  return (
    <EmployeeLayout
      title="Employee Dashboard"
      description="Review your workload and help resolve community issues."
    >
      {error && (
        <p className="employee-feedback error" role="alert">
          {error}
        </p>
      )}

      <section className="employee-stats-grid" aria-label="Issue summary">
        {cards.map((card) => (
          <article className="employee-stat-card" key={card.label}>
            <span className="employee-stat-icon" aria-hidden="true">
              <i className={card.icon} />
            </span>
            <div>
              <p>{card.label}</p>
              <strong>{loading ? "—" : card.value}</strong>
            </div>
          </article>
        ))}
      </section>

      <section className="employee-panel">
        <div className="employee-panel-heading">
          <h2>Recently assigned issues</h2>
          <Link to="/employee/assigned">View all</Link>
        </div>

        {loading ? (
          <p className="employee-loading">Loading assigned issues...</p>
        ) : recentIssues.length ? (
          <div className="employee-recent-list">
            {recentIssues.map((issue) => (
              <article className="employee-recent-item" key={issue._id}>
                <div>
                  <h3>{issue.title}</h3>
                  <p>
                    {issue.category} · {issue.address}
                  </p>
                </div>
                <span className="employee-status-pill">{issue.status}</span>
              </article>
            ))}
          </div>
        ) : (
          <div className="employee-empty-state">
            No issues are assigned to you yet. Browse unassigned issues to claim
            one.
          </div>
        )}
      </section>
    </EmployeeLayout>
  );
};

export default EmployeeHome;
