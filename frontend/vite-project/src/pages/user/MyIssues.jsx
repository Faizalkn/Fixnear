
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import UserSidebar from "./UserSidebar";
import ProfileAvatar from "../../components/ProfileAvatar";
import { API_BASE_URL, apiClient } from "../../config";
import { socket } from "../../socket";
import "./MyIssues.css";

const issueStatuses = [
  "Pending",
  "Verified",
  "Assigned",
  "In Progress",
  "Resolved",
  "Not Resolved",
  "Rejected",
];

const formatIssueDate = (value) => {
  if (!value) return "Date unavailable";

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString();
};

const MyIssues = () => {
  const [activeTab, setActiveTab] = useState("All");
  const [search, setSearch] = useState("");
  const [userName, setUserName] = useState(
    () => localStorage.getItem("name") || "User"
  );
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let active = true;

    const loadIssues = async () => {
      try {
        const response = await apiClient.get("/api/myissues");
        if (!Array.isArray(response.data.issues)) {
          throw new Error("The server returned an invalid issues response.");
        }

        if (active) {
          setIssues(response.data.issues);
          if (response.data.name) {
            setUserName(response.data.name);
            localStorage.setItem("name", response.data.name);
            window.dispatchEvent(new Event("fixnear-profile-updated"));
          }
        }
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              requestError.message ||
              "Unable to load your issues."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadIssues();
    return () => {
      active = false;
    };
  }, [reloadCount]);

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

  useEffect(() => {
    if (!selectedIssue) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setSelectedIssue(null);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedIssue]);

  const counts = Object.fromEntries([
    ["All", issues.length],
    ...issueStatuses.map((status) => [
      status,
      issues.filter((issue) => issue.status === status).length,
    ]),
  ]);

  const filteredIssues = useMemo(() => {
    return issues.filter((issue) => {
      const matchesTab = activeTab === "All" || issue.status === activeTab;
      const searchText = search.trim().toLowerCase();
      const shortIssueId = String(issue._id || "")
        .slice(-8)
        .toLowerCase();
      const searchableFields = [
        issue.title,
        issue._id,
        shortIssueId,
        issue.category,
        issue.address,
        issue.status,
      ];
      const matchesSearch = searchableFields.some((field) =>
        String(field || "").toLowerCase().includes(searchText)
      );

      return matchesTab && matchesSearch;
    });
  }, [issues, activeTab, search]);

  const getStatusClass = (status) => {
    const statusClassNames = {
      "In Progress": "progress",
      "Not Resolved": "not-resolved",
    };
    const className =
      statusClassNames[status] ||
      String(status || "")
        .toLowerCase()
        .replace(/\s+/g, "-");
    return `status-${className}`;
  };

  const tabs = ["All", ...issueStatuses];

  return (
    <div className="dashboard-container">
      <UserSidebar />
      <main className="main-content">
        <header className="top-header">
          <div>
            <h2>My Issues</h2>
            <p>Track and manage the issues reported by you.</p>
          </div>

          <div className="header-right">
            <Link to="/report-issue" className="new-issue-btn">
              + Report New Issue
            </Link>
            <div className="user-info">
              <ProfileAvatar name={userName} className="avatar" />
              <div>
                <h4>{userName}</h4>
                <p>Citizen</p>
              </div>
            </div>
          </div>
        </header>

      {/* Summary Cards */}
      <div className="my-issues-page">
      <div className="issue-summary">

        <div className="summary-card">
          <div className="summary-icon all-icon">
            <i className="fa-solid fa-file-lines"></i>
          </div>
          <div>
            <h3>{counts.All}</h3>
            <p>Total Issues</p>
          </div>
        </div>

        <div className="summary-card">
          <div className="summary-icon pending-icon">
            <i className="fa-regular fa-clock"></i>
          </div>
          <div>
            <h3>{counts.Pending}</h3>
            <p>Pending</p>
          </div>
        </div>

        <div className="summary-card">
          <div className="summary-icon progress-icon">
            <i className="fa-solid fa-spinner"></i>
          </div>
          <div>
            <h3>{counts["In Progress"]}</h3>
            <p>In Progress</p>
          </div>
        </div>

        <div className="summary-card">
          <div className="summary-icon resolved-icon">
            <i className="fa-solid fa-circle-check"></i>
          </div>
          <div>
            <h3>{counts.Resolved}</h3>
            <p>Resolved</p>
          </div>
        </div>

      </div>

      {/* Issues Container */}
      <div className="issues-container">

        <div className="issues-topbar">

          <div>
            <h3>My Reported Issues</h3>
            <p>View and track your reported problems</p>
          </div>

          {/* Search */}
          <div className="issue-search">
            <i className="fa-solid fa-magnifying-glass"></i>

            <input
              type="text"
              placeholder="Search issues..."
              aria-label="Search issues by title, ID, category, address, or status"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            {search && (
              <button
                type="button"
                aria-label="Clear issue search"
                onClick={() => setSearch("")}
              >
                ×
              </button>
            )}
          </div>

        </div>

        {/* Tabs */}
        <div className="issue-tabs">

          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              className={`issue-tab ${
                activeTab === tab ? "active" : ""
              }`}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
              <span>{counts[tab]}</span>
            </button>
          ))}

        </div>

        {/* Issues List */}
        <div className="issues-list">
          {loading ? (
            <div className="no-issues" role="status">
              <p>Loading your issues…</p>
            </div>
          ) : error ? (
            <div className="no-issues" role="alert">
              <h3>Unable to load issues</h3>
              <p>{error}</p>
              <button
                type="button"
                className="view-issue-btn"
                onClick={() => {
                  setLoading(true);
                  setError("");
                  setReloadCount((count) => count + 1);
                }}
              >
                Try again
              </button>
            </div>
          ) : filteredIssues.length > 0 ? (
            filteredIssues.map((issue) => (
              <div className="issue-item" key={issue._id}>
                {/* Issue Image */}
                <div className="issue-image">
                  {issue.images?.[0] && (
                    <img
                      src={`${API_BASE_URL}/uploads/issues/${encodeURIComponent(issue.images[0])}`}
                      alt={issue.title}
                    />
                  )}
                </div>

                {/* Issue Details */}
                <div className="issue-info">
                  <h4>{issue.title}</h4>

                  <div className="issue-meta">
                    <span>
                      #{String(issue._id || "").slice(-8).toUpperCase()}
                    </span>
                    <span className="meta-dot">•</span>
                    <span>{issue.category}</span>
                    <span className="meta-dot">•</span>
                    <span>{formatIssueDate(issue.createdAt)}</span>
                  </div>
                </div>

                {/* Status */}
                <div className="issue-status">
                  <span className={getStatusClass(issue.status)}>
                    {issue.status}
                  </span>
                </div>

                {/* View Button */}
                <button
                  type="button"
                  className="view-issue-btn"
                  onClick={() => setSelectedIssue(issue)}
                >
                  View
                </button>
              </div>
            ))
          ) : (
            <div className="no-issues">
              <i className="fa-regular fa-folder-open"></i>
              <h3>No issues found</h3>
              <p>
                {search
                  ? "Try searching with a different keyword."
                  : activeTab === "All"
                    ? "You have not reported any issues yet."
                    : `You have no ${activeTab.toLowerCase()} issues.`}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="issues-footer">
          Showing {filteredIssues.length} of {issues.length} issues
        </div>
      </div>
      </div>
      </main>

      {selectedIssue && (
        <div
          className="issue-dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedIssue(null);
          }}
        >
          <section
            className="issue-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="issue-dialog-title"
          >
            <div className="issue-dialog-header">
              <div>
                <p>Issue #{String(selectedIssue._id || "").slice(-8).toUpperCase()}</p>
                <h2 id="issue-dialog-title">{selectedIssue.title}</h2>
              </div>
              <button
                type="button"
                className="issue-dialog-close"
                aria-label="Close issue details"
                onClick={() => setSelectedIssue(null)}
              >
                ×
              </button>
            </div>
            <div className="issue-dialog-meta">
              <span className={getStatusClass(selectedIssue.status)}>
                {selectedIssue.status}
              </span>
              <span>{selectedIssue.category}</span>
              <span>{selectedIssue.severity} severity</span>
              <span>{formatIssueDate(selectedIssue.createdAt)}</span>
            </div>
            <p className="issue-dialog-description">
              {selectedIssue.description || "No description provided."}
            </p>
            {selectedIssue.address && (
              <p className="issue-dialog-address">
                <i className="fa-solid fa-location-dot" aria-hidden="true" />
                {selectedIssue.address}
              </p>
            )}
            {selectedIssue.images?.length > 0 && (
              <div className="issue-dialog-images">
                {selectedIssue.images.map((image) => (
                  <img
                    key={image}
                    src={`${API_BASE_URL}/uploads/issues/${encodeURIComponent(image)}`}
                    alt={`Photo for ${selectedIssue.title}`}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default MyIssues;
