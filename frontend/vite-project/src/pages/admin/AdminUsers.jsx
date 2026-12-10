import { useCallback, useEffect, useState } from "react";
import { apiClient } from "../../config";
import "./AdminManagement.css";

const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [district, setDistrict] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [selected, setSelected] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [savingId, setSavingId] = useState("");

  const loadUsers = useCallback(async (nextPage = 1) => {
    setLoading(true);
    setError("");
    try {
      const response = await apiClient.get("/api/admin/users", {
        params: {
          search: search || undefined,
          district: district || undefined,
          page: nextPage,
          limit: 20,
        },
      });
      setUsers(response.data.users);
      setPage(response.data.pagination.page);
      setPages(response.data.pagination.pages || 1);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load citizens.");
    } finally {
      setLoading(false);
    }
  }, [district, search]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadUsers();
    });
    return () => {
      active = false;
    };
  }, [loadUsers]);

  const toggleUserFlag = async (user, field) => {
    setSavingId(user._id);
    setError("");
    setNotice("");
    try {
      const response = await apiClient.patch(`/api/admin/users/${user._id}`, {
        [field]: !user[field],
      });
      setUsers((current) =>
        current.map((item) => (item._id === user._id ? response.data.user : item))
      );
      setNotice(
        field === "isBlocked"
          ? response.data.user.isBlocked
            ? "Citizen account blocked."
            : "Citizen account unblocked."
          : response.data.user.isVerified
            ? "Citizen account verified."
            : "Citizen verification removed."
      );
      if (selected?._id === user._id) {
        setSelected((current) => ({ ...current, ...response.data.user }));
      }
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to update citizen.");
    } finally {
      setSavingId("");
    }
  };

  const viewUser = async (user) => {
    setSelected(user);
    setComplaints([]);
    setError("");
    try {
      const [userResponse, issuesResponse] = await Promise.all([
        apiClient.get(`/api/admin/users/${user._id}`),
        apiClient.get(`/api/admin/users/${user._id}/complaints`),
      ]);
      setSelected(userResponse.data.user);
      setComplaints(issuesResponse.data.complaints);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load citizen details.");
    }
  };

  return (
    <section className="admin-management">
      <header className="admin-module-heading">
        <div>
          <h2>Citizen management</h2>
          <p>Review profiles, verify accounts, and manage account access.</p>
        </div>
      </header>
      <div className="admin-management-filters">
        <input
          placeholder="Search name, email or phone"
          aria-label="Search citizens"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <input
          placeholder="District"
          aria-label="Filter by district"
          value={district}
          onChange={(event) => setDistrict(event.target.value)}
        />
      </div>
      {error && <p className="admin-management-error" role="alert">{error}</p>}
      {notice && <p className="admin-management-notice" role="status">{notice}</p>}
      {loading ? (
        <p className="admin-management-empty">Loading citizens…</p>
      ) : users.length === 0 ? (
        <p className="admin-management-empty">No citizens match these filters.</p>
      ) : (
        <div className="admin-management-table-wrap">
          <table className="admin-management-table">
            <thead>
              <tr>
                <th>CITIZEN</th>
                <th>CONTACT</th>
                <th>DISTRICT</th>
                <th>REGISTERED</th>
                <th>VERIFICATION</th>
                <th>ACCESS</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user._id}>
                  <td><strong>{user.name}</strong></td>
                  <td>{user.email}<small>{user.phone}</small></td>
                  <td>{user.district || "—"}</td>
                  <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                  <td>{user.isVerified ? "Verified" : "Unverified"}</td>
                  <td>{user.isBlocked ? "Blocked" : "Active"}</td>
                  <td className="admin-management-actions">
                    <button type="button" onClick={() => viewUser(user)}>Profile</button>
                    <button
                      type="button"
                      disabled={savingId === user._id}
                      onClick={() => toggleUserFlag(user, "isVerified")}
                    >
                      {user.isVerified ? "Unverify" : "Verify"}
                    </button>
                    <button
                      type="button"
                      disabled={savingId === user._id}
                      onClick={() => toggleUserFlag(user, "isBlocked")}
                    >
                      {user.isBlocked ? "Unblock" : "Block"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!loading && pages > 1 && (
        <div className="admin-management-pagination">
          <button type="button" disabled={page <= 1} onClick={() => loadUsers(page - 1)}>Previous</button>
          <span>Page {page} of {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => loadUsers(page + 1)}>Next</button>
        </div>
      )}

      {selected && (
        <div className="admin-management-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelected(null);
        }}>
          <section className="admin-management-modal" role="dialog" aria-modal="true" aria-labelledby="admin-user-title">
            <div className="admin-management-modal-heading">
              <h2 id="admin-user-title">{selected.name}</h2>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close profile">×</button>
            </div>
            <dl className="admin-management-details">
              <div><dt>Email</dt><dd>{selected.email}</dd></div>
              <div><dt>Phone</dt><dd>{selected.phone}</dd></div>
              <div><dt>District</dt><dd>{selected.district || "—"}</dd></div>
              <div><dt>Address</dt><dd>{[selected.address, selected.city, selected.state, selected.pincode].filter(Boolean).join(", ")}</dd></div>
              <div><dt>Registered</dt><dd>{new Date(selected.createdAt).toLocaleString()}</dd></div>
              <div><dt>Account</dt><dd>{selected.isBlocked ? "Blocked" : "Active"}{selected.isVerified ? " · Verified" : " · Unverified"}</dd></div>
            </dl>
            {selected.idproof && (
              <a
                href={`${import.meta.env.VITE_API_BASE_URL || "http://localhost:5000"}/uploads/users/${encodeURIComponent(selected.idproof)}`}
                target="_blank"
                rel="noreferrer"
              >
                View identity document
              </a>
            )}
            <h3>Complaint history</h3>
            {complaints.length ? (
              <ul className="admin-user-complaint-history">
                {complaints.map((complaint) => (
                  <li key={complaint._id}>
                    <strong>{complaint.title}</strong>
                    <span>{complaint.category} · {complaint.status}</span>
                    <small>{new Date(complaint.createdAt).toLocaleDateString()}</small>
                  </li>
                ))}
              </ul>
            ) : <p>No complaints reported.</p>}
          </section>
        </div>
      )}
    </section>
  );
};

export default AdminUsers;
