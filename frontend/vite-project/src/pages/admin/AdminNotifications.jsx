import { useCallback, useEffect, useState } from "react";
import { apiClient } from "../../config";
import "./AdminManagement.css";

const AdminNotifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [filters, setFilters] = useState({ channel: "", status: "" });
  const [form, setForm] = useState({
    audience: "citizens",
    subject: "",
    message: "",
  });
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadNotifications = useCallback(async (page = 1) => {
    setLoading(true);
    setError("");
    try {
      const response = await apiClient.get("/api/admin/notifications", {
        params: {
          ...Object.fromEntries(
            Object.entries(filters).filter(([, value]) => value)
          ),
          page,
          limit: 25,
        },
      });
      setNotifications(response.data.notifications);
      setPagination(response.data.pagination);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load notification history."
      );
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadNotifications();
    });
    return () => {
      active = false;
    };
  }, [loadNotifications]);

  const sendAnnouncement = async (event) => {
    event.preventDefault();
    setSending(true);
    setError("");
    setNotice("");
    try {
      const response = await apiClient.post(
        "/api/admin/notifications/announcements",
        form
      );
      setNotice(
        `${response.data.message}: ${response.data.sent} sent, ${response.data.failed} failed.`
      );
      setForm((current) => ({ ...current, subject: "", message: "" }));
      await loadNotifications(1);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to send the announcement."
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="admin-management">
      <header className="admin-module-heading">
        <div>
          <h2>Notifications</h2>
          <p>Review email and WhatsApp delivery history or send an email announcement.</p>
        </div>
      </header>

      <form className="admin-announcement-form" onSubmit={sendAnnouncement}>
        <h3>Send announcement</h3>
        <div className="admin-announcement-fields">
          <label>
            Recipients
            <select
              value={form.audience}
              onChange={(event) =>
                setForm((current) => ({ ...current, audience: event.target.value }))
              }
            >
              <option value="citizens">Citizens</option>
              <option value="employees">Government employees</option>
              <option value="all">Citizens and employees</option>
            </select>
          </label>
          <label>
            Subject
            <input
              maxLength={150}
              required
              value={form.subject}
              onChange={(event) =>
                setForm((current) => ({ ...current, subject: event.target.value }))
              }
            />
          </label>
          <label className="admin-announcement-message">
            Message
            <textarea
              maxLength={2000}
              minLength={5}
              required
              rows={4}
              value={form.message}
              onChange={(event) =>
                setForm((current) => ({ ...current, message: event.target.value }))
              }
            />
          </label>
        </div>
        <p>Maximum 1,000 recipients per announcement. Message is sent as email.</p>
        <button type="submit" disabled={sending}>
          {sending ? "Sending…" : "Send announcement"}
        </button>
      </form>

      <div className="admin-management-filters admin-notification-filters">
        <select
          aria-label="Filter by channel"
          value={filters.channel}
          onChange={(event) =>
            setFilters((current) => ({ ...current, channel: event.target.value }))
          }
        >
          <option value="">All channels</option>
          <option value="email">Email</option>
          <option value="whatsapp">WhatsApp</option>
        </select>
        <select
          aria-label="Filter by delivery status"
          value={filters.status}
          onChange={(event) =>
            setFilters((current) => ({ ...current, status: event.target.value }))
          }
        >
          <option value="">All delivery states</option>
          <option value="sent">Sent</option>
          <option value="failed">Failed</option>
        </select>
      </div>
      {error && <p className="admin-management-error" role="alert">{error}</p>}
      {notice && <p className="admin-management-notice" role="status">{notice}</p>}
      {loading ? (
        <p className="admin-management-empty">Loading notification history…</p>
      ) : notifications.length === 0 ? (
        <p className="admin-management-empty">No notification records match these filters.</p>
      ) : (
        <div className="admin-management-table-wrap">
          <table className="admin-management-table">
            <thead>
              <tr>
                <th>CHANNEL</th>
                <th>RECIPIENT</th>
                <th>EVENT</th>
                <th>RELATED COMPLAINT</th>
                <th>DELIVERY</th>
                <th>TIME</th>
              </tr>
            </thead>
            <tbody>
              {notifications.map((item) => (
                <tr key={item._id}>
                  <td>{item.channel}</td>
                  <td>{item.recipient}</td>
                  <td>{item.event}</td>
                  <td>{item.relatedIssue?.title || "—"}</td>
                  <td>
                    <span className={`admin-notification-status ${item.status}`}>
                      {item.status}
                    </span>
                    {item.failureReason && <small>{item.failureReason}</small>}
                  </td>
                  <td>{new Date(item.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!loading && pagination.pages > 1 && (
        <div className="admin-management-pagination">
          <button type="button" disabled={pagination.page <= 1} onClick={() => loadNotifications(pagination.page - 1)}>Previous</button>
          <span>Page {pagination.page} of {pagination.pages} · {pagination.total} records</span>
          <button type="button" disabled={pagination.page >= pagination.pages} onClick={() => loadNotifications(pagination.page + 1)}>Next</button>
        </div>
      )}
    </section>
  );
};

export default AdminNotifications;
