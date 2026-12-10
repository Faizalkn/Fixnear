import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
} from "react-leaflet";
import { apiClient } from "../../config";
import "leaflet/dist/leaflet.css";
import "./AdminComplaintMap.css";

const statusColors = {
  Pending: "#f59e0b",
  Verified: "#8b5cf6",
  Assigned: "#06b6d4",
  "In Progress": "#3b82f6",
  Resolved: "#10b981",
  Rejected: "#ef4444",
  "Not Resolved": "#f97316",
};

const AdminComplaintMap = () => {
  const [complaints, setComplaints] = useState([]);
  const [filters, setFilters] = useState({
    department: "",
    district: "",
    severity: "",
    status: "",
  });
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMapData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = Object.fromEntries(
        Object.entries({ ...filters, limit: 100 }).filter(([, value]) => value)
      );
      const response = await apiClient.get("/api/admin/complaints", { params });
      setComplaints(response.data.complaints);
      setDepartments(response.data.filters.departments);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load complaint map data."
      );
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) loadMapData();
    });
    return () => {
      active = false;
    };
  }, [loadMapData]);

  const density = useMemo(() => {
    const counts = new Map();
    for (const complaint of complaints) {
      const key = `${Number(complaint.latitude).toFixed(3)},${Number(
        complaint.longitude
      ).toFixed(3)}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [complaints]);

  const validComplaints = complaints.filter(
    (complaint) =>
      Number.isFinite(Number(complaint.latitude)) &&
      Number.isFinite(Number(complaint.longitude))
  );

  return (
    <section className="admin-complaint-map">
      <header className="admin-module-heading">
        <div>
          <h2>Complaint map</h2>
          <p>Explore complaint locations and nearby report concentrations.</p>
        </div>
        <span>{validComplaints.length} mapped</span>
      </header>

      <div className="admin-map-filters">
        <select
          aria-label="Filter map by department"
          value={filters.department}
          onChange={(event) =>
            setFilters((current) => ({
              ...current,
              department: event.target.value,
            }))
          }
        >
          <option value="">All departments</option>
          {departments.map((department) => <option key={department}>{department}</option>)}
        </select>
        <input
          aria-label="Filter map by district"
          placeholder="District"
          value={filters.district}
          onChange={(event) =>
            setFilters((current) => ({ ...current, district: event.target.value }))
          }
        />
        <select
          aria-label="Filter map by severity"
          value={filters.severity}
          onChange={(event) =>
            setFilters((current) => ({ ...current, severity: event.target.value }))
          }
        >
          <option value="">All priorities</option>
          {["Low", "Medium", "High", "Critical"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <select
          aria-label="Filter map by status"
          value={filters.status}
          onChange={(event) =>
            setFilters((current) => ({ ...current, status: event.target.value }))
          }
        >
          <option value="">All statuses</option>
          {Object.keys(statusColors).map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      {error && <p className="admin-module-error" role="alert">{error}</p>}
      {loading ? (
        <p className="admin-module-empty">Loading complaint map…</p>
      ) : validComplaints.length === 0 ? (
        <p className="admin-module-empty">No complaints with locations match these filters.</p>
      ) : (
        <MapContainer
          center={[10.8505, 76.2711]}
          zoom={7}
          scrollWheelZoom
          className="admin-leaflet-map"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {validComplaints.map((complaint) => {
            const densityKey = `${Number(complaint.latitude).toFixed(3)},${Number(
              complaint.longitude
            ).toFixed(3)}`;
            const nearbyCount = density.get(densityKey) || 1;
            return (
              <CircleMarker
                key={complaint._id}
                center={[Number(complaint.latitude), Number(complaint.longitude)]}
                radius={Math.min(7 + nearbyCount * 2, 20)}
                pathOptions={{
                  color: statusColors[complaint.status] || "#64748b",
                  fillColor: statusColors[complaint.status] || "#64748b",
                  fillOpacity: Math.min(0.35 + nearbyCount * 0.1, 0.8),
                  weight: 2,
                }}
              >
                <Popup>
                  <strong>{complaint.title}</strong>
                  <br />
                  {complaint.category} · {complaint.status}
                  <br />
                  {complaint.address}
                  <br />
                  Priority: {complaint.priority || complaint.severity}
                  <br />
                  {complaint.userId?.name || "Citizen"}
                  <br />
                  {nearbyCount > 1 && `${nearbyCount} reports in this area`}
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      )}
      <div className="admin-map-legend" aria-label="Complaint status marker legend">
        {Object.entries(statusColors).map(([status, color]) => (
          <span key={status}><i style={{ backgroundColor: color }} />{status}</span>
        ))}
      </div>
      <p className="admin-map-note">
        Larger, more opaque markers indicate multiple complaints in a nearby location.
      </p>
    </section>
  );
};

export default AdminComplaintMap;
