import { useCallback, useEffect, useState } from "react";
import { apiClient } from "../../config";
import { socket } from "../../socket";
import "./AdminComplaints.css";

const STATUSES = [
  "Pending",
  "Verified",
  "Assigned",
  "In Progress",
  "Resolved",
  "Not Resolved",
  "Rejected",
];
const PRIORITIES = ["Low", "Medium", "High", "Critical"];

const AdminComplaints = () => {
  const [complaints, setComplaints] = useState([]);
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    department: "",
    district: "",
    severity: "",
  });
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [selected, setSelected] = useState(null);
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadComplaints = useCallback(async (page = 1) => {
    setLoading(true);
    setError("");
    try {
      const params = Object.fromEntries(
        Object.entries({ ...filters, page, limit: 20 }).filter(([, value]) => value)
      );
      const response = await apiClient.get("/api/admin/complaints", { params });
      setComplaints(response.data.complaints);
      setPagination(response.data.pagination);
      setDepartments(response.data.filters.departments);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to load complaints."
      );
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadComplaints();
    });
    return () => {
      active = false;
    };
  }, [loadComplaints]);

  useEffect(() => {
    const refreshComplaints = () => loadComplaints(pagination.page);
    socket.on("issueCreated", refreshComplaints);
    socket.on("issueAssigned", refreshComplaints);
    socket.on("issueStatusChanged", refreshComplaints);
    return () => {
      socket.off("issueCreated", refreshComplaints);
      socket.off("issueAssigned", refreshComplaints);
      socket.off("issueStatusChanged", refreshComplaints);
    };
  }, [loadComplaints, pagination.page]);

  useEffect(() => {
    apiClient
      .get("/api/admin/employees", { params: { limit: 100 } })
      .then((response) =>
        setEmployees(
          response.data.employees.filter(
            (employee) => employee.isActive !== false && employee.isVerified
          )
        )
      )
      .catch((requestError) => {
        setError(
          requestError.response?.data?.message || "Unable to load employees."
        );
      });
  }, []);

  const openDetails = async (complaint) => {
    setSelected(complaint);
    setDetails(null);
    setError("");
    try {
      const response = await apiClient.get(
        `/api/admin/complaints/${complaint._id}`
      );
      setDetails(response.data);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load complaint details."
      );
    }
  };

  const updateComplaint = async (complaintId, updates) => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiClient.patch(`/api/admin/complaints/${complaintId}`, updates);
      setNotice("Complaint updated.");
      await loadComplaints(pagination.page);
      if (selected?._id === complaintId) await openDetails({ _id: complaintId });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to update complaint."
      );
    } finally {
      setSaving(false);
    }
  };

  const assignComplaint = async (complaintId, employeeId) => {
    if (!employeeId) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await apiClient.post(`/api/admin/complaints/${complaintId}/assign`, {
        employeeId,
      });
      setNotice(
        response.data.employeeNotified
          ? "Complaint assigned and employee notified."
          : `Complaint assigned, but notification failed: ${response.data.notificationError || "delivery status unavailable"}`
      );
      await loadComplaints(pagination.page);
      if (selected?._id === complaintId) await openDetails({ _id: complaintId });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to assign complaint."
      );
    } finally {
      setSaving(false);
    }
  };

  const runComplaintAction = async (complaintId, action) => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await apiClient.post(
        `/api/admin/complaints/${complaintId}/${action}`,
        { note: action === "reopen" ? "Reopened after admin review" : undefined }
      );
      setNotice(response.data.message);
      await loadComplaints(pagination.page);
      if (selected?._id === complaintId) await openDetails({ _id: complaintId });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          `Unable to ${action} complaint.`
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="admin-complaints">
      <header className="admin-module-heading">
        <div>
          <h2>Complaint management</h2>
          <p>Search, review, assign, and update citizen complaints.</p>
        </div>
        <span>{pagination.total.toLocaleString()} complaints</span>
      </header>

      <div className="admin-complaint-filters">
        <input
          aria-label="Search complaints"
          placeholder="Search title, citizen, or complaint ID"
          value={filters.search}
          onChange={(event) =>
            setFilters((current) => ({ ...current, search: event.target.value }))
          }
        />
        <select
          aria-label="Filter by status"
          value={filters.status}
          onChange={(event) =>
            setFilters((current) => ({ ...current, status: event.target.value }))
          }
        >
          <option value="">All statuses</option>
          {STATUSES.map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>
        <select
          aria-label="Filter by department"
          value={filters.department}
          onChange={(event) =>
            setFilters((current) => ({
              ...current,
              department: event.target.value,
            }))
          }
        >
          <option value="">All departments</option>
          {departments.map((department) => (
            <option key={department}>{department}</option>
          ))}
        </select>
        <input
          aria-label="Filter by district"
          placeholder="District"
          value={filters.district}
          onChange={(event) =>
            setFilters((current) => ({ ...current, district: event.target.value }))
          }
        />
        <select
          aria-label="Filter by severity"
          value={filters.severity}
          onChange={(event) =>
            setFilters((current) => ({
              ...current,
              severity: event.target.value,
            }))
          }
        >
          <option value="">All priorities</option>
          {PRIORITIES.map((priority) => (
            <option key={priority}>{priority}</option>
          ))}
        </select>
      </div>

      {error && <p className="admin-module-error" role="alert">{error}</p>}
      {notice && <p className="admin-module-notice" role="status">{notice}</p>}

      {loading ? (
        <p className="admin-module-empty">Loading complaints…</p>
      ) : complaints.length === 0 ? (
        <p className="admin-module-empty">No complaints match these filters.</p>
      ) : (
        <div className="admin-module-table-wrap">
          <table className="admin-module-table">
            <thead>
              <tr>
                <th>COMPLAINT</th>
                <th>CITIZEN / DISTRICT</th>
                <th>DEPARTMENT</th>
                <th>STATUS</th>
                <th>PRIORITY</th>
                <th>ASSIGNEE</th>
                <th>REPORTED</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {complaints.map((complaint) => (
                <tr key={complaint._id}>
                  <td>
                    <strong>{complaint.title}</strong>
                    <small>{complaint._id}</small>
                  </td>
                  <td>
                    {complaint.userId?.name || "Citizen"}
                    <small>{complaint.userId?.district || "District unavailable"}</small>
                  </td>
                  <td>{complaint.routingDepartments?.join(", ") || "Unassigned"}</td>
                  <td>
                    <span className={`admin-status-badge ${complaint.status.toLowerCase().replaceAll(" ", "-")}`}>
                      {complaint.status}
                    </span>
                  </td>
                  <td>{complaint.priority || complaint.severity}</td>
                  <td>{complaint.assignedTo?.name || "Unassigned"}</td>
                  <td>{new Date(complaint.createdAt).toLocaleDateString()}</td>
                  <td>
                    <button type="button" onClick={() => openDetails(complaint)}>
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pagination.pages > 1 && (
        <div className="admin-module-pagination">
          <button
            type="button"
            disabled={pagination.page <= 1 || loading}
            onClick={() => loadComplaints(pagination.page - 1)}
          >
            Previous
          </button>
          <span>
            Page {pagination.page} of {pagination.pages}
          </span>
          <button
            type="button"
            disabled={pagination.page >= pagination.pages || loading}
            onClick={() => loadComplaints(pagination.page + 1)}
          >
            Next
          </button>
        </div>
      )}

      {selected && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <section
            className="admin-complaint-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-complaint-title"
          >
            <div className="admin-modal-heading">
              <div>
                <h2 id="admin-complaint-title">
                  {details?.complaint.title || selected.title}
                </h2>
                <p>{selected._id}</p>
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close details">
                ×
              </button>
            </div>
            {!details ? (
              <p className="admin-module-empty">Loading complaint details…</p>
            ) : (
              <>
                <p>{details.complaint.description}</p>
                <dl className="admin-complaint-detail-grid">
                  <div><dt>Citizen</dt><dd>{details.complaint.userId?.name} · {details.complaint.userId?.email}</dd></div>
                  <div><dt>Category</dt><dd>{details.complaint.category}</dd></div>
                  <div><dt>Severity</dt><dd>{details.complaint.severity}</dd></div>
                  <div><dt>Location</dt><dd>{details.complaint.address}</dd></div>
                  <div><dt>Department</dt><dd>{details.complaint.routingDepartments?.join(", ") || "Not routed"}</dd></div>
                  <div><dt>Status</dt><dd>{details.complaint.status}</dd></div>
                </dl>

                <a
                  className="admin-map-link"
                  href={`https://www.openstreetmap.org/?mlat=${details.complaint.latitude}&mlon=${details.complaint.longitude}#map=16/${details.complaint.latitude}/${details.complaint.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View location on map
                </a>

                {details.complaint.images?.length > 0 && (
                  <div className="admin-complaint-images">
                    {details.complaint.images.map((image) => (
                      <a
                        key={image}
                        href={`${import.meta.env.VITE_API_BASE_URL || "http://localhost:5000"}/uploads/issues/${encodeURIComponent(image)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <img
                          src={`${import.meta.env.VITE_API_BASE_URL || "http://localhost:5000"}/uploads/issues/${encodeURIComponent(image)}`}
                          alt="Complaint evidence"
                        />
                      </a>
                    ))}
                  </div>
                )}

                {details.duplicateCandidates.length > 0 && (
                  <div className="admin-duplicate-warning">
                    <strong>Possible nearby duplicates</strong>
                    <ul>
                      {details.duplicateCandidates.map((duplicate) => (
                        <li key={duplicate._id}>
                          {duplicate.title} · {duplicate.status} · {duplicate._id}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="admin-complaint-actions">
                  <label>
                    Status
                    <select
                      value={details.complaint.status}
                      disabled={saving}
                      onChange={(event) =>
                        updateComplaint(details.complaint._id, {
                          status: event.target.value,
                          note: "Status updated by admin",
                        })
                      }
                    >
                      {STATUSES.map((status) => <option key={status}>{status}</option>)}
                    </select>
                  </label>
                  <label>
                    Priority
                    <select
                      value={details.complaint.priority || details.complaint.severity}
                      disabled={saving}
                      onChange={(event) =>
                        updateComplaint(details.complaint._id, {
                          priority: event.target.value,
                        })
                      }
                    >
                      {PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}
                    </select>
                  </label>
                  <label>
                    Assign / reassign
                    <select
                      value=""
                      disabled={saving}
                      onChange={(event) =>
                        assignComplaint(details.complaint._id, event.target.value)
                      }
                    >
                      <option value="">Choose employee…</option>
                      {employees
                        .filter(
                          (employee) =>
                            !details.complaint.routingDepartments?.length ||
                            details.complaint.routingDepartments.includes(employee.department)
                        )
                        .map((employee) => (
                          <option key={employee._id} value={employee._id}>
                            {employee.name} · {employee.department}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>

                <div className="admin-complaint-actions-footer">
                  <button
                    type="button"
                    disabled={saving || details.complaint.status === "Resolved"}
                    onClick={() =>
                      runComplaintAction(details.complaint._id, "escalate")
                    }
                  >
                    Escalate
                  </button>
                  {details.complaint.status === "Resolved" && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        runComplaintAction(details.complaint._id, "reopen")
                      }
                    >
                      Reopen complaint
                    </button>
                  )}
                </div>

                <h3>Status history</h3>
                {details.complaint.statusHistory?.length ? (
                  <ol className="admin-status-history">
                    {details.complaint.statusHistory.map((entry, index) => (
                      <li key={`${entry.changedAt}-${index}`}>
                        <strong>{entry.status}</strong>
                        <span>{entry.note || "Status changed"}</span>
                        <time>{new Date(entry.changedAt).toLocaleString()}</time>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p>No status history has been recorded.</p>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </section>
  );
};

export default AdminComplaints;
