import { useCallback, useEffect, useState } from "react";
import { apiClient } from "../../config";
import "./AdminManagement.css";
import "./AdminReports.css";

const AdminReports = () => {
  const [filters, setFilters] = useState({
    from: "",
    to: "",
    status: "",
    department: "",
    district: "",
  });
  const [departments, setDepartments] = useState([]);
  const [report, setReport] = useState({ summary: null, complaints: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => value)
      );
      const response = await apiClient.get("/api/admin/reports", { params });
      setReport(response.data);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to load report data."
      );
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadReport();
    });
    return () => {
      active = false;
    };
  }, [loadReport]);

  useEffect(() => {
    apiClient
      .get("/api/admin/departments")
      .then((response) => setDepartments(response.data.departments))
      .catch((requestError) =>
        setError(
          requestError.response?.data?.message ||
            "Unable to load department filters."
        )
      );
  }, []);

  const exportCsv = async () => {
    setError("");
    try {
      const response = await apiClient.get("/api/admin/reports", {
        params: {
          ...Object.fromEntries(
            Object.entries(filters).filter(([, value]) => value)
          ),
          format: "csv",
        },
        responseType: "blob",
      });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = "fixnear-complaint-report.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to export CSV report."
      );
    }
  };

  return (
    <section className="admin-management admin-reports-page">
      <header className="admin-module-heading">
        <div>
          <h2>Reports &amp; analytics</h2>
          <p>Filter complaint performance data and export a CSV report.</p>
        </div>
        <button type="button" onClick={exportCsv} disabled={loading}>
          Export CSV
        </button>
      </header>

      <div className="admin-report-filters">
        <label>From<input type="date" value={filters.from} onChange={(event) => setFilters((current) => ({ ...current, from: event.target.value }))} /></label>
        <label>To<input type="date" value={filters.to} onChange={(event) => setFilters((current) => ({ ...current, to: event.target.value }))} /></label>
        <label>
          Status
          <select value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}>
            <option value="">All statuses</option>
            {["Pending", "Verified", "Assigned", "In Progress", "Resolved", "Not Resolved", "Rejected"].map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
        <label>
          Department
          <select value={filters.department} onChange={(event) => setFilters((current) => ({ ...current, department: event.target.value }))}>
            <option value="">All departments</option>
            {departments.map((department) => <option key={department}>{department}</option>)}
          </select>
        </label>
        <label>District<input value={filters.district} onChange={(event) => setFilters((current) => ({ ...current, district: event.target.value }))} placeholder="All districts" /></label>
      </div>

      {error && <p className="admin-management-error" role="alert">{error}</p>}
      {loading ? (
        <p className="admin-management-empty">Loading reports…</p>
      ) : (
        <>
          <div className="admin-report-summary">
            <article><span>Complaints in report</span><strong>{report.summary.total}</strong></article>
            <article><span>Resolved complaints</span><strong>{report.summary.resolved}</strong></article>
            <article><span>Resolution rate</span><strong>{report.summary.resolutionPercentage}%</strong></article>
            <article>
              <span>Average resolution time</span>
              <strong>
                {report.summary.averageResolutionMs === null
                  ? "—"
                  : `${(report.summary.averageResolutionMs / 86400000).toFixed(1)} days`}
              </strong>
            </article>
          </div>
          {report.summary.capped && (
            <p className="admin-report-cap">
              Showing the latest 5,000 matching complaints. Narrow the date range to export a smaller report.
            </p>
          )}
          {report.complaints.length ? (
            <div className="admin-management-table-wrap">
              <table className="admin-management-table admin-report-table">
                <thead>
                  <tr><th>COMPLAINT</th><th>CITIZEN / DISTRICT</th><th>DEPARTMENT</th><th>EMPLOYEE</th><th>STATUS</th><th>REPORTED</th></tr>
                </thead>
                <tbody>
                  {report.complaints.slice(0, 100).map((complaint) => (
                    <tr key={complaint._id}>
                      <td><strong>{complaint.title}</strong><small>{complaint._id} · {complaint.category}</small></td>
                      <td>{complaint.userId?.name || "Citizen"}<small>{complaint.userId?.district || "—"}</small></td>
                      <td>{complaint.routingDepartments?.join(", ") || "—"}</td>
                      <td>{complaint.assignedTo?.name || "—"}</td>
                      <td>{complaint.status}</td>
                      <td>{new Date(complaint.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {report.complaints.length > 100 && (
                <p className="admin-report-cap">Showing the first 100 rows here. CSV export includes up to 5,000.</p>
              )}
            </div>
          ) : (
            <p className="admin-management-empty">No complaints match this report.</p>
          )}
        </>
      )}
    </section>
  );
};

export default AdminReports;
