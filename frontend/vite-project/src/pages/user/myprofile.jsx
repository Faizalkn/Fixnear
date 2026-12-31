
import React, { useEffect, useState } from "react";
import UserSidebar from "./UserSidebar";
import { apiClient } from "../../config";
import "./MyProfile.css";

const MyProfile = () => {

  const [profile, setProfile] = useState({
    name: "",
    address: "",
    state: "",
    district: "",
    village: "",
    city: "",
    pincode: "",
    phone: "",
    profilepic: "",
    whatsappNotificationsOptIn: false
  });

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });

  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState("");
  const googleProfilePicture =
    typeof profile.profilepic === "string" &&
    /^https:\/\/(?:[^/]+\.)?googleusercontent\.com\//i.test(profile.profilepic)
      ? profile.profilepic
      : "";

  // Fetch profile
  useEffect(() => {
    const getProfile = async () => {
      try {
        const res = await apiClient.get("/api/userprofile");

        setProfile({
          ...profile,
          ...res.data,
          phone: String(res.data.phone || ""),
          pincode: String(res.data.pincode || "")
        });

        localStorage.setItem("name", res.data.name);
        window.dispatchEvent(new Event("fixnear-profile-updated"));

      } catch (err) {
        setError(err.response?.data?.message || "Unable to load profile");
      } finally {
        setLoading(false);
      }
    };

    getProfile();
  }, []);

  // Fetch profile photo
  useEffect(() => {
    if (!profile.profilepic || googleProfilePicture) return;

    const getPhoto = async () => {
      try {
        const res = await apiClient.get("/api/userprofile/photo", {
          responseType: "blob"
        });

        setProfilePhotoUrl(URL.createObjectURL(res.data));

      } catch (err) {
        console.log(err);
      }
    };

    getPhoto();
  }, [profile.profilepic, googleProfilePicture]);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setProfile({
      ...profile,
      [name]: value
    });

    setError("");
    setMessage("");
  };

  // Handle password changes
  const handlePasswordChange = (e) => {
    const { name, value } = e.target;

    setPasswords({
      ...passwords,
      [name]: value
    });
  };

  // Handle photo selection
  const handlePhotoChange = (e) => {
    const file = e.target.files[0];

    setPhoto(file);
    setPreview(URL.createObjectURL(file));
  };

  // Update profile
  const handleProfileSubmit = async (e) => {
    e.preventDefault();

    setSaving(true);
    setError("");
    setMessage("");

    const formData = new FormData();

    Object.keys(profile).forEach((key) => {
      if (key !== "profilepic") {
        formData.append(key, profile[key]);
      }
    });

    if (photo) {
      formData.append("profilepic", photo);
    }

    try {
      const res = await apiClient.patch("/api/userprofile", formData);

      setProfile({ ...profile, ...res.data });
      setPhoto(null);
      setPreview("");

      localStorage.setItem("name", res.data.name);
      window.dispatchEvent(new Event("fixnear-profile-updated"));

      setMessage("Profile updated successfully.");

    } catch (err) {
      setError(err.response?.data?.message || "Unable to update profile");
    } finally {
      setSaving(false);
    }
  };

  // Update password
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const res = await apiClient.patch(
        "/api/userprofile/password",
        passwords
      );

      setPasswords({
        currentPassword: "",
        newPassword: "",
        confirmPassword: ""
      });

      setMessage(res.data.message);

    } catch (err) {
      setError(err.response?.data?.message || "Unable to update password");
    } finally {
      setSaving(false);
    }
  };

  const displayedPhoto = preview || profilePhotoUrl || googleProfilePicture;

  return (
    <div className="dashboard-container">

      <UserSidebar />

      <main className="main-content">

        <header className="top-header">
          <div>
            <h2>My Profile</h2>
            <p>Manage your personal information and account security.</p>
          </div>
        </header>

        {error && <p className="profile-notice profile-error">{error}</p>}
        {message && <p className="profile-notice profile-success">{message}</p>}

        {loading ? (
          <p className="profile-loading">Loading your profile...</p>
        ) : (

          <div className="profile-page">

            {/* Personal Information */}

            <form className="profile-card" onSubmit={handleProfileSubmit}>

              <div className="profile-card-heading">
                <h3>Personal information</h3>
                <p>Update your contact and location details.</p>
              </div>

              <div className="profile-photo-field">

                <div className="profile-photo-preview">
                  {displayedPhoto ? (
                    <img src={displayedPhoto} alt="Profile" />
                  ) : (
                    profile.name.charAt(0).toUpperCase() || "U"
                  )}
                </div>

                <div>
                  <label htmlFor="profilepic">Profile photo</label>
                  <input
                    id="profilepic"
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                  />
                  <small>PNG, JPG or WEBP; maximum file size 5 MB.</small>
                </div>

              </div>

              <div className="profile-fields">

                {["name", "phone", "address", "state", "district", "village", "city", "pincode"].map((field) => (

                  <label
                    className={`profile-field ${field === "address" ? "profile-field-wide" : ""}`}
                    key={field}
                  >
                    <span>{field.charAt(0).toUpperCase() + field.slice(1)}</span>

                    <input
                      name={field}
                      value={profile[field]}
                      onChange={handleChange}
                      required
                    />

                  </label>

                ))}

              </div>

              <label className="whatsapp-opt-in">
                <input
                  type="checkbox"
                  name="whatsappNotificationsOptIn"
                  checked={Boolean(profile.whatsappNotificationsOptIn)}
                  onChange={(event) =>
                    setProfile({
                      ...profile,
                      whatsappNotificationsOptIn: event.target.checked
                    })
                  }
                />
                <span>
                  Receive WhatsApp messages from FixNear about my complaints.
                  I can turn these notifications off at any time.
                </span>
              </label>

              <div className="profile-form-actions">
                <button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save profile"}
                </button>
              </div>

            </form>

            {/* Change Password */}

            <form className="profile-card" onSubmit={handlePasswordSubmit}>

              <div className="profile-card-heading">
                <h3>Change password</h3>
                <p>Enter your current password before choosing a new one.</p>
              </div>

              <div className="profile-fields">

                {["currentPassword", "newPassword", "confirmPassword"].map((field) => (

                  <label className="profile-field" key={field}>
                    <span>
                      {field === "currentPassword"
                        ? "Current password"
                        : field === "newPassword"
                        ? "New password"
                        : "Confirm new password"}
                    </span>

                    <input
                      type="password"
                      name={field}
                      value={passwords[field]}
                      onChange={handlePasswordChange}
                      minLength={field === "currentPassword" ? undefined : 8}
                      required
                    />

                  </label>

                ))}

              </div>

              <div className="profile-form-actions">
                <button type="submit" disabled={saving}>
                  {saving ? "Updating..." : "Update password"}
                </button>
              </div>

            </form>

          </div>
        )}

      </main>
    </div>
  );
};

export default MyProfile;
