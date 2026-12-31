import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiClient } from "../../config";
import "../../Login.css";
import "./CompleteProfile.css";

const initialProfile = {
  phone: "",
  address: "",
  state: "",
  district: "",
  taluk: "",
  village: "",
  pincode: "",
};

const CompleteProfile = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(initialProfile);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setProfile((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);

    try {
      const { data } = await apiClient.post(
        "/api/userprofile/complete",
        profile,
        { timeout: 120000 }
      );
      localStorage.setItem("accessToken", data.accessToken);
      localStorage.setItem("isProfileCompleted", "true");
      navigate("/user/home", { replace: true });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to save your profile. Please try again."
      );
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  };

  return (
    <main className="login-container">
      <section className="login-card complete-profile-card">
        <h2>Complete Your Profile</h2>
        <p className="login-subtitle">
          Add the details below to continue to FixNear.
        </p>

        {error && <div className="login-error" role="alert">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="complete-profile-fields">
            {[
              ["phone", "Phone number", "tel", "9876543210"],
              ["address", "Address", "text", "Street and area"],
              ["state", "State", "text", "State"],
              ["district", "District", "text", "District"],
              ["taluk", "Taluk", "text", "Taluk"],
              ["village", "Village", "text", "Village"],
              ["pincode", "Pincode", "text", "6-digit pincode"],
            ].map(([name, label, type, placeholder]) => (
              <div className="login-field" key={name}>
                <label htmlFor={name}>{label}</label>
                <input
                  id={name}
                  name={name}
                  type={type}
                  value={profile[name]}
                  onChange={handleChange}
                  placeholder={placeholder}
                  required
                  maxLength={
                    name === "phone" ? 10 : name === "pincode" ? 6 : undefined
                  }
                  pattern={
                    name === "phone"
                      ? "[6-9][0-9]{9}"
                      : name === "pincode"
                        ? "[1-9][0-9]{5}"
                        : undefined
                  }
                  title={
                    name === "phone"
                      ? "Enter a valid 10-digit Indian phone number"
                      : name === "pincode"
                        ? "Enter a valid 6-digit pincode"
                        : undefined
                  }
                />
              </div>
            ))}
          </div>
          <button type="submit" disabled={loading}>
            {loading ? "Saving..." : "Save and Continue"}
          </button>
        </form>
      </section>
    </main>
  );
};

export default CompleteProfile;
