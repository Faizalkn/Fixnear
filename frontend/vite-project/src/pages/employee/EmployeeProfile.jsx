import { useEffect, useState } from "react";
import { apiClient } from "../../config";
import EmployeeLayout from "./EmployeeLayout";
import EmployeeAvatar from "./EmployeeAvatar";
import { useIssueRoutingMetadata } from "../../hooks/useIssueRoutingMetadata";

const initialProfile = {
  name: "",
  email: "",
  phone: "",
  employeeId: "",
  department: "",
  designation: "",
  office: "",
  serviceArea: "",
};

const initialPasswords = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

const EmployeeProfile = () => {
  const { departments, loading: routingLoading, error: routingError } =
    useIssueRoutingMetadata();
  const [profile, setProfile] = useState(initialProfile);
  const [passwords, setPasswords] = useState(initialPasswords);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    const fetchProfile = async () => {
      try {
        const response = await apiClient.get("/api/employee/profile");
        if (active) {
          setProfile({ ...initialProfile, ...response.data });
          localStorage.setItem("name", response.data.name);
          window.dispatchEvent(
            new Event("fixnear-employee-profile-updated")
          );
        }
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Unable to load your employee profile."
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

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0] || null;
    setProfilePhoto(file);
    setPhotoPreview(file ? URL.createObjectURL(file) : "");
    setError("");
    setSuccess("");
  };

  const handlePhotoSubmit = async (event) => {
    event.preventDefault();
    if (!profilePhoto) {
      setError("Choose a profile photo first.");
      return;
    }

    setSavingPhoto(true);
    setError("");
    setSuccess("");
    const formData = new FormData();
    formData.append("profilepic", profilePhoto);

    try {
      const response = await apiClient.patch(
        "/api/employee/profile/photo",
        formData
      );
      setProfilePhoto(null);
      setPhotoPreview("");
      window.dispatchEvent(new Event("fixnear-employee-profile-updated"));
      setSuccess(response.data.message);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to update your profile photo."
      );
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setSavingProfile(true);
    setError("");
    setSuccess("");

    const { name, phone, department, designation, office, serviceArea } =
      profile;

    try {
      const response = await apiClient.patch("/api/employee/profile", {
        name,
        phone,
        department,
        designation,
        office,
        serviceArea,
      });
      setProfile({ ...initialProfile, ...response.data.employee });
      localStorage.setItem("name", response.data.employee.name);
      window.dispatchEvent(new Event("fixnear-employee-profile-updated"));
      setSuccess(response.data.message);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to update your employee profile."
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
        "/api/employee/profile/password",
        passwords
      );
      setPasswords(initialPasswords);
      setSuccess(response.data.message);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to update your password."
      );
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <EmployeeLayout
      title="Employee Profile"
      description="Update your work details and account password."
    >
      {error && (
        <p className="employee-feedback error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="employee-feedback success" role="status">
          {success}
        </p>
      )}

      {loading ? (
        <div className="employee-panel employee-loading">
          Loading your profile...
        </div>
      ) : (
        <>
          <form className="employee-profile-card" onSubmit={handlePhotoSubmit}>
            <h2>Profile photo</h2>
            <p>Choose a JPG, PNG, or WEBP image up to 5 MB.</p>
            <div className="employee-photo-editor">
              {photoPreview ? (
                <span className="employee-photo-preview">
                  <img src={photoPreview} alt="Preview of selected profile" />
                </span>
              ) : (
                <EmployeeAvatar name={profile.name} className="employee-photo-preview" />
              )}
              <label className="employee-profile-field employee-photo-input">
                Choose image
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhotoChange}
                />
              </label>
              <button
                className="employee-primary-button"
                type="submit"
                disabled={savingPhoto || !profilePhoto}
              >
                {savingPhoto ? "Uploading..." : "Save photo"}
              </button>
            </div>
          </form>

          <form
            className="employee-profile-card"
            onSubmit={handleProfileSubmit}
          >
            <h2>Profile details</h2>
            <p>
              Keep your department details up to date. Your department
              determines which unassigned reports you can claim.
            </p>

            <div className="employee-profile-grid">
              <label className="employee-profile-field">
                Name
                <input
                  name="name"
                  value={profile.name}
                  onChange={handleProfileChange}
                  required
                />
              </label>
              <label className="employee-profile-field">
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
              <label className="employee-profile-field">
                Department
                <select
                  name="department"
                  value={profile.department}
                  onChange={handleProfileChange}
                  disabled={routingLoading || !!routingError}
                  required
                >
                  <option value="" disabled>
                    {routingLoading ? "Loading departments..." : "Select department"}
                  </option>
                  {profile.department &&
                    !departments.includes(profile.department) && (
                      <option value={profile.department} disabled>
                        {profile.department} (not in authority list)
                      </option>
                    )}
                  {departments.map((department) => (
                    <option value={department} key={department}>
                      {department}
                    </option>
                  ))}
                </select>
                {routingError && <small role="alert">{routingError}</small>}
              </label>
              <label className="employee-profile-field">
                Designation
                <input
                  name="designation"
                  value={profile.designation}
                  onChange={handleProfileChange}
                  required
                />
              </label>
              <label className="employee-profile-field">
                Office
                <input
                  name="office"
                  value={profile.office}
                  onChange={handleProfileChange}
                  required
                />
              </label>
              <label className="employee-profile-field">
                Service area
                <input
                  name="serviceArea"
                  value={profile.serviceArea}
                  onChange={handleProfileChange}
                  required
                />
              </label>
              <label className="employee-profile-field">
                Email
                <input value={profile.email} readOnly />
              </label>
              <label className="employee-profile-field">
                Employee ID
                <input value={profile.employeeId} readOnly />
              </label>
            </div>

            <div className="employee-profile-actions">
              <button
                className="employee-primary-button"
                type="submit"
                disabled={savingProfile}
              >
                {savingProfile ? "Saving..." : "Save profile"}
              </button>
            </div>
          </form>

          <form
            className="employee-profile-card"
            onSubmit={handlePasswordSubmit}
          >
            <h2>Change password</h2>
            <p>Enter your current password before choosing a new one.</p>

            <div className="employee-profile-grid">
              {[
                ["currentPassword", "Current password", undefined],
                ["newPassword", "New password", 8],
                ["confirmPassword", "Confirm new password", 8],
              ].map(([field, label, minLength]) => (
                <label className="employee-profile-field" key={field}>
                  {label}
                  <input
                    name={field}
                    type="password"
                    autoComplete={
                      field === "currentPassword"
                        ? "current-password"
                        : "new-password"
                    }
                    minLength={minLength}
                    value={passwords[field]}
                    onChange={handlePasswordChange}
                    required
                  />
                </label>
              ))}
            </div>

            <div className="employee-profile-actions">
              <button
                className="employee-primary-button"
                type="submit"
                disabled={savingPassword}
              >
                {savingPassword ? "Updating..." : "Update password"}
              </button>
            </div>
          </form>
        </>
      )}
    </EmployeeLayout>
  );
};

export default EmployeeProfile;
