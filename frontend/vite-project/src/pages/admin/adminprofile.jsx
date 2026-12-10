import { useEffect, useState } from "react";
import { apiClient } from "../../config";

const initialProfile = {
  name: "",
  email: "",
  phone: "",
  role: "",
};

const initialPasswords = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

const AdminProfile = () => {
  const [profile, setProfile] = useState(initialProfile);
  const [passwords, setPasswords] = useState(initialPasswords);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    const fetchProfile = async () => {
      try {
        const response = await apiClient.get("/api/admin/profile");
        if (active) {
          setProfile({ ...initialProfile, ...response.data });
          localStorage.setItem("name", response.data.name);
          localStorage.setItem("role", response.data.role);
          window.dispatchEvent(new Event("fixnear-admin-profile-updated"));
        }
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Unable to load your admin profile.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchProfile();
    return () => {
      active = false;
    };
  }, []);

  const handleProfileChange = (event) => {
    const { name, value } = event.target;
    setProfile((current) => ({ ...current, [name]: value }));
    setError("");
    setSuccess("");
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setSavingProfile(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiClient.patch("/api/admin/profile", {
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
      });
      setProfile((current) => ({
        ...current,
        ...response.data.admin,
      }));
      localStorage.setItem("name", response.data.admin.name);
      localStorage.setItem("role", response.data.admin.role);
      window.dispatchEvent(new Event("fixnear-admin-profile-updated"));
      setSuccess(response.data.message);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to update your admin profile.",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = (event) => {
    const { name, value } = event.target;
    setPasswords((current) => ({ ...current, [name]: value }));
    setError("");
    setSuccess("");
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setSavingPassword(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiClient.patch(
        "/api/admin/profile/password",
        passwords,
      );
      setPasswords(initialPasswords);
      setSuccess(response.data.message);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to update your password.",
      );
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="admin-panel admin-profile-loading">
        Loading profile...
      </div>
    );
  }

  return (
    <div className="admin-profile-page">
      {error && (
        <p className="admin-profile-feedback error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="admin-profile-feedback success" role="status">
          {success}
        </p>
      )}

      <form className="admin-profile-card" onSubmit={handleProfileSubmit}>
        <h2>Profile details</h2>
        <p>Update the name, email, and phone shown on your admin account.</p>

        <div className="admin-profile-grid">
          <label className="admin-profile-field">
            Name
            <input
              name="name"
              value={profile.name}
              onChange={handleProfileChange}
              required
            />
          </label>
          <label className="admin-profile-field">
            Email
            <input
              name="email"
              type="email"
              value={profile.email}
              onChange={handleProfileChange}
              required
            />
          </label>
          <label className="admin-profile-field">
            Phone
            <input
              name="phone"
              type="tel"
              inputMode="numeric"
              maxLength="10"
              value={profile.phone}
              onChange={handleProfileChange}
              required
            />
          </label>
          <label className="admin-profile-field">
            Account role
            <input value={profile.role} readOnly />
          </label>
        </div>

        <div className="admin-profile-actions">
          <button type="submit" disabled={savingProfile}>
            {savingProfile ? "Saving..." : "Save profile"}
          </button>
        </div>
      </form>

      <form className="admin-profile-card" onSubmit={handlePasswordSubmit}>
        <h2>Change password</h2>
        <p>Enter your current password before choosing a new password.</p>

        <div className="admin-profile-grid">
          {[
            ["currentPassword", "Current password"],
            ["newPassword", "New password"],
            ["confirmPassword", "Confirm new password"],
          ].map(([field, label]) => (
            <label className="admin-profile-field" key={field}>
              {label}
              <input
                name={field}
                type="password"
                autoComplete={
                  field === "currentPassword"
                    ? "current-password"
                    : "new-password"
                }
                minLength={8}
                value={passwords[field]}
                onChange={handlePasswordChange}
                required
              />
            </label>
          ))}
        </div>

        <div className="admin-profile-actions">
          <button type="submit" disabled={savingPassword}>
            {savingPassword ? "Updating..." : "Update password"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AdminProfile;
