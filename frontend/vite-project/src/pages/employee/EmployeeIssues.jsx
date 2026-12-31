import { useEffect, useState } from "react";
import { apiClient } from "../../config";
import { socket } from "../../socket";
import EmployeeLayout from "./EmployeeLayout";

const EmployeeIssues = ({ mode }) => {
  const isUnassigned = mode === "unassigned";
  const [issues, setIssues] = useState([]);
  const [updates, setUpdates] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingIssueId, setSavingIssueId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let active = true;

    const fetchIssues = async () => {
      setLoading(true);
      setError("");

      try {
        const endpoint = isUnassigned
          ? "/api/employee/issues/unassigned"
          : "/api/employee/issues/assigned";
        const response = await apiClient.get(endpoint);
        if (active) setIssues(response.data.issues);
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message || "Unable to load issues."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchIssues();
    return () => {
      active = false;
    };
  }, [isUnassigned, reloadCount]);

  useEffect(() => {
    const refreshIssues = () => setReloadCount((count) => count + 1);
    socket.on("issueCreated", refreshIssues);
    socket.on("issueAssigned", refreshIssues);
    socket.on("issueStatusChanged", refreshIssues);
    return () => {
      socket.off("issueCreated", refreshIssues);
      socket.off("issueAssigned", refreshIssues);
      socket.off("issueStatusChanged", refreshIssues);
    };
  }, []);

  const updateIssueForm = (issueId, field, value) => {
    setUpdates((current) => ({
      ...current,
      [issueId]: {
        ...current[issueId],
        [field]: value,
      },
    }));
    setError("");
    setMessage("");
  };

  const handleClaim = async (issueId) => {
    setSavingIssueId(issueId);
    setError("");
    setMessage("");

    try {
      const response = await apiClient.post(
        `/api/employee/issues/${issueId}/claim`
      );
      setIssues((current) => current.filter((issue) => issue._id !== issueId));
      setMessage(response.data.message);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to claim this issue."
      );
    } finally {
      setSavingIssueId("");
    }
  };

  const handleUnassign = async (issueId) => {
    setSavingIssueId(issueId);
    setError("");
    setMessage("");

    try {
      const response = await apiClient.post(
        `/api/employee/issues/${issueId}/unassign`
      );
      setIssues((current) => current.filter((issue) => issue._id !== issueId));
      setMessage(response.data.message);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to unassign this issue."
      );
    } finally {
      setSavingIssueId("");
    }
  };

  const handleUpdate = async (event, issueId) => {
    event.preventDefault();
    const update = updates[issueId] || {};

    if (!update.status) {
      setError("Choose a status before updating the issue.");
      return;
    }

    setSavingIssueId(issueId);
    setError("");
    setMessage("");

    try {
      const response = await apiClient.patch(
        `/api/employee/issues/${issueId}/status`,
        {
          status: update.status,
          resolutionDescription: update.resolutionDescription || "",
        }
      );
      setIssues((current) =>
        current.map((issue) =>
          issue._id === issueId ? response.data.issue : issue
        )
      );
      setUpdates((current) => ({
        ...current,
        [issueId]: { status: "", resolutionDescription: "" },
      }));
      setMessage(response.data.message);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to update this issue."
      );
    } finally {
      setSavingIssueId("");
    }
  };

  return (
    <EmployeeLayout
      title={isUnassigned ? "Unassigned Issues" : "Assigned Issues"}
      description={
        isUnassigned
          ? "Claim an available issue in your service area."
          : "Update the status of issues assigned to you."
      }
    >
      {error && (
        <p className="employee-feedback error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="employee-feedback success" role="status">
          {message}
        </p>
      )}

      {loading ? (
        <div className="employee-panel employee-loading">Loading issues...</div>
      ) : issues.length ? (
        <div className="employee-issues-list">
          {issues.map((issue) => {
            const update = updates[issue._id] || {};

            return (
              <article className="employee-issue-card" key={issue._id}>
                <div className="employee-issue-header">
                  <div>
                    <h2>{issue.title}</h2>
                    <p>
                      {issue.category} · {issue.severity} severity
                    </p>
                  </div>
                  <span className="employee-status-pill">{issue.status}</span>
                </div>

                <p className="employee-issue-description">
                  {issue.description}
                </p>

                {issue.status === "Not Resolved" && (
                  <p className="employee-issue-not-resolved" role="status">
                    This issue has been marked as not resolved. Add a remark
                    below to explain why.
                  </p>
                )}

                {!isUnassigned && issue.resolutionDescription?.trim() && (
                  <section className="employee-issue-remarks" aria-label="Issue remarks">
                    <h3>Remarks</h3>
                    <p>{issue.resolutionDescription}</p>
                  </section>
                )}

                <div className="employee-issue-meta">
                  <span>
                    <i className="fa-solid fa-location-dot" aria-hidden="true" />{" "}
                    {issue.address}
                  </span>
                  <span>
                    <i className="fa-solid fa-user" aria-hidden="true" />{" "}
                    {issue.userId?.name || "Citizen"}
                  </span>
                  <span>
                    <i className="fa-regular fa-calendar" aria-hidden="true" />{" "}
                    {new Date(issue.createdAt).toLocaleDateString("en-IN")}
                  </span>
                </div>

                {isUnassigned ? (
                  <button
                    type="button"
                    className="employee-primary-button employee-claim-button"
                    disabled={savingIssueId === issue._id}
                    onClick={() => handleClaim(issue._id)}
                  >
                    {savingIssueId === issue._id ? "Claiming..." : "Claim issue"}
                  </button>
                ) : (
                  <div className="employee-assigned-issue-actions">
                  <form
                    className="employee-issue-update"
                    onSubmit={(event) => handleUpdate(event, issue._id)}
                  >
                    <label>
                      Update status
                      <select
                        value={update.status || ""}
                        onChange={(event) =>
                          updateIssueForm(
                            issue._id,
                            "status",
                            event.target.value
                          )
                        }
                        required
                      >
                        <option value="">Choose status</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                        <option value="Not Resolved">Not Resolved</option>
                      </select>
                    </label>

                    {["In Progress", "Resolved", "Not Resolved"].includes(update.status) && (
                      <label>
                        {update.status === "Resolved"
                          ? "Resolution details"
                          : update.status === "Not Resolved"
                            ? "Remarks"
                            : "Progress remarks"}
                        <textarea
                          value={update.resolutionDescription || ""}
                          onChange={(event) =>
                            updateIssueForm(
                              issue._id,
                              "resolutionDescription",
                              event.target.value
                            )
                          }
                          placeholder={
                            update.status === "Resolved"
                              ? "Describe how the issue was resolved"
                              : update.status === "Not Resolved"
                                ? "Explain why the issue is not resolved"
                                : "Add an optional progress update"
                          }
                          required={update.status !== "In Progress"}
                        />
                      </label>
                    )}

                    <button
                      type="submit"
                      className="employee-primary-button"
                      disabled={savingIssueId === issue._id}
                    >
                      {savingIssueId === issue._id ? "Updating..." : "Update"}
                    </button>
                  </form>
                  {issue.status !== "Resolved" && (
                    <button
                      type="button"
                      className="employee-unassign-button"
                      disabled={savingIssueId === issue._id}
                      onClick={() => handleUnassign(issue._id)}
                    >
                      {savingIssueId === issue._id ? "Unassigning..." : "Unassign"}
                    </button>
                  )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="employee-panel employee-empty-state">
          {isUnassigned
            ? "There are no unassigned issues available right now."
            : "No issues are currently assigned to you."}
        </div>
      )}
    </EmployeeLayout>
  );
};

export default EmployeeIssues;
