import React from "react";
import { NavLink } from "react-router-dom";
import UserSidebar from "./UserSidebar";
import ProfileAvatar from "../../components/ProfileAvatar";
import axios from "axios";
import { apiClient } from "../../config";
import { useState, useEffect } from "react";

//location function
const getLocation = async (lat, lon) => {
  try {
    const response = await axios.get(
      "https://nominatim.openstreetmap.org/reverse",
      {
        params: {
          format: "jsonv2",
          lat,
          lon,
        },
      }
    );

    return response.data.display_name;

  } catch (error) {
    console.error("Location error:", error);
    return "Location unavailable";
  }
};

const Userhome = () => {
const [userName, setUserName] = useState(
  () => localStorage.getItem("name") || "User"
);
const [issues, setIssues] = useState([]);

useEffect(() => {
  const updateName = () => {
    setUserName(localStorage.getItem("name") || "User");
  };

  window.addEventListener("fixnear-profile-updated", updateName);
  return () =>
    window.removeEventListener("fixnear-profile-updated", updateName);
}, []);

useEffect(() => {
  const fetchIssues = async () => {
    try {
      const response = await apiClient.get("/api/myissues");

      setIssues(response.data.issues||[]);
    } catch (err) {
      console.error("Error fetching issues:", err);
    }
  };
    fetchIssues();
}, []);
 // location details
const [locations, setLocations] = useState({});

useEffect(() => {
  const fetchLocations = async () => {
    const result = {};

    for (const issue of issues) {
      result[issue._id] = await getLocation(
        issue.latitude,
        issue.longitude
      );
    }

    setLocations(result);
  };

  if (issues.length > 0) {
    fetchLocations();
  }
}, [issues]);
  const totalIssues = issues.length;
  const pending = issues.filter(
    (issue) => issue.status === "Pending"
  ).length;
  const inProgress = issues.filter(
    (issue) => issue.status === "In Progress"
  ).length;
  const resolved = issues.filter(
    (issue) => issue.status === "Resolved"
  ).length;

  const stats = [
    {
      title: "Total Issues",
      count: totalIssues,
      color: "blue",
      icon: "▤",
    },
    {
      title: "Pending",
      count: pending,
      color: "orange",
      icon: "◷",
    },
    {
      title: "In Progress",
      count: inProgress,
      color: "purple",
      icon: "↻",
    },
    {
      title: "Resolved",
      count: resolved,
      color: "green",
      icon: "✓",
    },
  ];

  return (
    <div className="dashboard-container">
      <UserSidebar />

      {/* Main Content */}
      <main className="main-content">

        {/* Top Header */}
        <header className="top-header">
          <div>
            <h2>Dashboard</h2>
            <p>Welcome back! Here's what's happening in your community.</p>
          </div>

          <div className="header-right">
            <div className="user-info">
              <ProfileAvatar name={userName} className="avatar" />
              <div>
                <h4>{userName}</h4>
                <p>Citizen</p>
              </div>
            </div>
          </div>
        </header>

        {/* Welcome Section */}
        <section className="welcome-section">
          <div>
            <h1>Making Our Community Better!</h1>
            <p>
              Report local problems and help make your
              neighbourhood a better place to live.
            </p>
            <NavLink to="/report-issue" className="report-btn">
              + Report an Issue
            </NavLink>
          </div>
          <div className="welcome-decoration">⌖</div>
        </section>

        {/* Statistics */}
        <section className="stats-section">
          <div className="section-heading">
            <h3>Issue Overview</h3>
            <p>Summary of reported community issues</p>
          </div>

          <div className="stats-grid">
            {stats.map((item) => (
              <div className="stat-card" key={item.title}>
                <div className={`stat-icon ${item.color}`}>
                  {item.icon}
                </div>
                <div>
                  <p>{item.title}</p>
                  <h2>{item.count}</h2>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Reported Issues */}
        <section className="issues-section">

          <div className="issues-heading">
            <div>
              <h3>Reported Issues</h3>
              <p>Recently reported issues in your community</p>
            </div>

            <NavLink to="/my-issues" className="view-all">
              View All →
            </NavLink>
          </div>

          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Issue Details</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Reported Date</th>
                  <th>Status</th>
                  <th>Remarks</th>
                </tr>
              </thead>

              <tbody>
                {issues.map((issue) => (
                  <tr key={issue.id}>
                    <td>
                      <div className="issue-title">
                        <strong>{issue.title}</strong>
                        <span>{issue.id}</span>
                      </div>
                    </td>

                    <td>{issue.category}</td>

                    <td>  {locations[issue._id] || "Loading..."}</td>

                    <td> {new Date(issue.createdAt).toLocaleDateString("en-IN")}</td>

                    <td>
                      <span
                        className={`status-badge ${issue.status
                          .toLowerCase()
                          .replace(" ", "-")}`}
                      >
                        {issue.status}
                      </span>
                    </td>
                    <td>
                      {issue.resolutionDescription?.trim() ? (
                        <span className="user-issue-remark">
                          {issue.resolutionDescription}
                        </span>
                      ) : (
                        <span className="user-issue-no-remark">No remarks yet</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </section>

      </main>
    </div>
  );
};

export default Userhome;
