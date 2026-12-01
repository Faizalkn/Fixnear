
import React, { useMemo, useState,useEffect } from "react";
import { Link } from "react-router-dom";
import UserSidebar from "./UserSidebar";
import ProfileAvatar from "../../components/ProfileAvatar";
import { apiClient } from "../../config";
import "./MyIssues.css";



const MyIssues = () => {

  const [activeTab, setActiveTab] = useState("All");
  const [search, setSearch] = useState("");
  const [userName, setUserName] = useState(
    () => localStorage.getItem("name") || "User"
  );
  // Sample issues - replace with API data later
const [issues, setIssues] = useState([]);

useEffect(() => {
  const fetchIssues = async () => {
    try {
      const response = await apiClient.get("/api/myissues");

      setIssues(response.data.issues);
      if (response.data.name) {
        setUserName(response.data.name);
        localStorage.setItem("name", response.data.name);
        window.dispatchEvent(new Event("fixnear-profile-updated"));
      }
    } catch (err) {
      console.error("Error fetching issues:", err);
    }
  };

  fetchIssues();
}, []);

  // Count issues based on status
  const counts = {
    All: issues.length,
    Pending: issues.filter(
      (issue) => issue.status === "Pending"
    ).length,
    "In Progress": issues.filter(
      (issue) => issue.status === "In Progress"
    ).length,
    Resolved: issues.filter(
      (issue) => issue.status === "Resolved"
    ).length,
  };

  // Filter issues by tab and search
  const filteredIssues = useMemo(() => {
    return issues.filter((issue) => {

      const matchesTab =
        activeTab === "All" || issue.status === activeTab;

      const searchText = search.toLowerCase();

      const matchesSearch =
        issue.title.toLowerCase().includes(searchText) ||
        issue.issueId.toLowerCase().includes(searchText) ||
        issue.category.toLowerCase().includes(searchText);

      return matchesTab && matchesSearch;
    });
  }, [activeTab, search]);

  // Status class
  const getStatusClass = (status) => {
    switch (status) {
      case "Pending":
        return "status-pending";

      case "In Progress":
        return "status-progress";

      case "Resolved":
        return "status-resolved";

      default:
        return "";
    }
  };

  // View issue
  const handleViewIssue = (issue) => {
    // Replace with your issue details route
    console.log("Selected issue:", issue);

    // Example:
    // navigate(`/issue/${issue._id}`);
  };

  const tabs = [
    "All",
    "Pending",
    "In Progress",
    "Resolved",
  ];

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
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            {search && (
              <button
                type="button"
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

          {filteredIssues.length > 0 ? (

            filteredIssues.map((issue) => (

              <div className="issue-item" key={issue._id}>

                {/* Issue Image */}
                <div className="issue-image">
                  <img
                    src={issue.image}
                    alt={issue.title}
                  />
                </div>

                {/* Issue Details */}
                <div className="issue-info">
                  <h4>{issue.title}</h4>

                  <div className="issue-meta">
                    <span>{issue.issueId}</span>
                    <span className="meta-dot">•</span>
                    <span>{issue.category}</span>
                    <span className="meta-dot">•</span>
                    <span>{issue.date}</span>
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
                  onClick={() => handleViewIssue(issue)}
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
    </div>
  );
};

export default MyIssues;
