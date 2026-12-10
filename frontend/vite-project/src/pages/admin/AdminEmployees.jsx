import { useCallback, useEffect, useState } from "react";
import { apiClient } from "../../config";
import "./AdminManagement.css";

const initialEmployee = {
  name: "",
  email: "",
  phone: "",
  employeeId: "",
  department: "",
  designation: "",
  office: "",
  serviceArea: "",
  district: "",
  password: "",
  idproof: null,
};

const AdminEmployees = () => {
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [verificationFilter, setVerificationFilter] = useState("");
  const [verificationSummary, setVerificationSummary] = useState({
    total: 0,
    verified: 0,
    unverified: 0,
  });
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [form, setForm] = useState(initialEmployee);
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadEmployees = useCallback(async (nextPage = 1) => {
    setLoading(true);
    setError("");
    try {
      const response = await apiClient.get("/api/admin/employees", {
        params: {
          search: search || undefined,
          department: departmentFilter || undefined,
          isVerified: verificationFilter || undefined,
          page: nextPage,
          limit: 20,
        },
      });
      setEmployees(response.data.employees);
      setDepartments(response.data.departments);
      setVerificationSummary(
        response.data.verificationSummary || {
          total: 0,
          verified: 0,
          unverified: 0,
        }
      );
      setPage(response.data.pagination.page);
      setPages(response.data.pagination.pages || 1);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to load employees."
      );
    } finally {
      setLoading(false);
    }
  }, [departmentFilter, search, verificationFilter]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadEmployees();
    });
    return () => {
      active = false;
    };
  }, [loadEmployees]);

  const updateEmployee = async (employee, updates) => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await apiClient.patch(
        `/api/admin/employees/${employee._id}`,
        updates
      );
      setEmployees((current) =>
        current.map((item) =>
          item._id === employee._id
            ? { ...item, ...response.data.employee }
            : item
        )
      );
      setNotice("Employee record updated.");
      setEditing(null);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to update employee."
      );
    } finally {
      setSaving(false);
    }
  };

  const createEmployee = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        if (value !== null && value !== "") formData.append(key, value);
      });
      await apiClient.post("/api/admin/employees", formData);
      setForm(initialEmployee);
      setNotice("Government employee created and activated.");
      await loadEmployees();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message || "Unable to create employee."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleFormChange = (event) => {
    const { name, value, files } = event.target;
    setForm((current) => ({
      ...current,
      [name]: files ? files[0] : value,
    }));
  };

  return (
    <section className="admin-management">
      <header className="admin-module-heading">
        <div>
          <h2>Government employee management</h2>
          <p>Manage employee access, verification, service areas, and workload.</p>
        </div>
      </header>

      <div className="employee-verification-summary" aria-label="Employee verification summary">
        <button type="button" className={!verificationFilter ? "active" : ""} onClick={() => setVerificationFilter("")}>
          <span className="summary-icon all"><i className="fa-solid fa-users" /></span>
          <span><strong>{verificationSummary.total}</strong><small>All employees</small></span>
        </button>
        <button type="button" className={verificationFilter === "true" ? "active" : ""} onClick={() => setVerificationFilter("true")}>
          <span className="summary-icon verified"><i className="fa-solid fa-circle-check" /></span>
          <span><strong>{verificationSummary.verified}</strong><small>Verified</small></span>
        </button>
        <button type="button" className={verificationFilter === "false" ? "active" : ""} onClick={() => setVerificationFilter("false")}>
          <span className="summary-icon unverified"><i className="fa-solid fa-clock" /></span>
          <span><strong>{verificationSummary.unverified}</strong><small>Waiting verification</small></span>
        </button>
      </div>

      <details className="admin-employee-create">
        <summary>Add government employee</summary>
        <form onSubmit={createEmployee}>
          <div className="admin-employee-create-grid">
            {[
              ["name", "Full name"],
              ["email", "Email address"],
              ["phone", "10-digit phone"],
              ["employeeId", "Employee ID"],
              ["designation", "Designation"],
              ["office", "Office"],
              ["serviceArea", "Service area"],
              ["district", "District"],
              ["password", "Temporary password"],
            ].map(([name, label]) => (
              <label key={name}>
                {label}
                <input
                  name={name}
                  type={name === "password" ? "password" : "text"}
                  value={form[name]}
                  required
                  minLength={name === "password" ? 8 : undefined}
                  onChange={handleFormChange}
                />
              </label>
            ))}
            <label>
              Department
              <select
                name="department"
                value={form.department}
                required
                onChange={handleFormChange}
              >
                <option value="">Select department</option>
                {departments.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label>
              Government ID proof
              <input
                name="idproof"
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                required
                onChange={handleFormChange}
              />
            </label>
          </div>
          <button type="submit" disabled={saving}>
            {saving ? "Creating…" : "Create employee"}
          </button>
        </form>
      </details>

      <div className="admin-management-filters">
        <input
          placeholder="Search name, email or employee ID"
          aria-label="Search employees"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          aria-label="Filter by department"
          value={departmentFilter}
          onChange={(event) => setDepartmentFilter(event.target.value)}
        >
          <option value="">All departments</option>
          {departments.map((department) => <option key={department}>{department}</option>)}
        </select>
        <select
          aria-label="Filter by verification"
          value={verificationFilter}
          onChange={(event) => setVerificationFilter(event.target.value)}
        >
          <option value="">All verification statuses</option>
          <option value="true">Verified</option>
          <option value="false">Waiting verification</option>
        </select>
      </div>
      {error && <p className="admin-management-error" role="alert">{error}</p>}
      {notice && <p className="admin-management-notice" role="status">{notice}</p>}
      {loading ? (
        <p className="admin-management-empty">Loading employees…</p>
      ) : employees.length === 0 ? (
        <p className="admin-management-empty">No employees match these filters.</p>
      ) : (
        <div className="admin-management-table-wrap">
          <table className="admin-management-table admin-employee-table">
            <thead>
              <tr>
                <th>EMPLOYEE</th>
                <th>DEPARTMENT / AREA</th>
                <th>ASSIGNED</th>
                <th>RESOLVED</th>
                <th>AVG RESOLUTION</th>
                <th>VERIFICATION</th>
                <th>ACCESS</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {employees.map((employee) => (
                <tr key={employee._id}>
                  <td>
                    <strong>{employee.name}</strong>
                    <small>{employee.employeeId} · {employee.email}</small>
                  </td>
                  <td>
                    {employee.department}
                    <small>{employee.district || employee.serviceArea}</small>
                  </td>
                  <td>{employee.performance.assigned}</td>
                  <td>{employee.performance.resolved}</td>
                  <td>
                    {employee.performance.averageResolutionMs
                      ? `${Math.round(employee.performance.averageResolutionMs / 86400000)} days`
                      : "—"}
                  </td>
                  <td>
                    <span className={`employee-verification-badge ${employee.isVerified ? "verified" : "unverified"}`}>
                      <i className={`fa-solid ${employee.isVerified ? "fa-circle-check" : "fa-clock"}`} aria-hidden="true" />
                      {employee.isVerified ? "Verified" : "Waiting verification"}
                    </span>
                  </td>
                  <td>{employee.isActive === false ? "Inactive" : "Active"}</td>
                  <td className="admin-management-actions">
                    <button type="button" onClick={() => setEditing({ ...employee })}>Edit</button>
                    <button
                      type="button"
                      className={`employee-verification-action ${employee.isVerified ? "unverify" : "verify"}`}
                      disabled={saving}
                      onClick={() =>
                        updateEmployee(employee, { isVerified: !employee.isVerified })
                      }
                    >
                      {employee.isVerified ? "Unverify" : "Verify"}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        updateEmployee(employee, {
                          isActive: employee.isActive === false,
                        })
                      }
                    >
                      {employee.isActive === false ? "Activate" : "Deactivate"}
                    </button>
                    <a
                      href={`${import.meta.env.VITE_API_BASE_URL || "http://localhost:5000"}/uploads/goveemployee/${encodeURIComponent(employee.idproof)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      ID proof
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!loading && pages > 1 && (
        <div className="admin-management-pagination">
          <button type="button" disabled={page <= 1} onClick={() => loadEmployees(page - 1)}>Previous</button>
          <span>Page {page} of {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => loadEmployees(page + 1)}>Next</button>
        </div>
      )}

      {editing && (
        <div className="admin-management-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setEditing(null);
        }}>
          <form
            className="admin-management-modal"
            onSubmit={(event) => {
              event.preventDefault();
              const { _id, name, email, phone, employeeId, department, designation, office, serviceArea, district } = editing;
              updateEmployee(
                { _id },
                { name, email, phone, employeeId, department, designation, office, serviceArea, district }
              );
            }}
          >
            <div className="admin-management-modal-heading">
              <h2>Edit employee</h2>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close editor">×</button>
            </div>
            <div className="admin-employee-create-grid">
              {[
                ["name", "Full name"],
                ["email", "Email address"],
                ["phone", "Phone"],
                ["employeeId", "Employee ID"],
                ["designation", "Designation"],
                ["office", "Office"],
                ["serviceArea", "Service area"],
                ["district", "District"],
              ].map(([name, label]) => (
                <label key={name}>
                  {label}
                  <input
                    value={editing[name] || ""}
                    onChange={(event) =>
                      setEditing((current) => ({ ...current, [name]: event.target.value }))
                    }
                  />
                </label>
              ))}
              <label>
                Department
                <select
                  value={editing.department}
                  onChange={(event) =>
                    setEditing((current) => ({ ...current, department: event.target.value }))
                  }
                >
                  {departments.map((department) => <option key={department}>{department}</option>)}
                </select>
              </label>
            </div>
            <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save employee"}</button>
          </form>
        </div>
      )}
    </section>
  );
};

export default AdminEmployees;
