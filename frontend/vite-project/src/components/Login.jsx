
import React, { useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import "../Login.css";
import { apiClient } from "../config";
import { GoogleLogin } from "@react-oauth/google";
import { authenticateWithGoogle } from "../utils/googleAuth";
import { connectSocket } from "../socket";

const Login = () => {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);

    try {
      const response = await apiClient.post("/api/login", { email, password }, { timeout: 120000 });

      const { accessToken, user } = response.data;

      if (!accessToken || !user || !user.role) {
        setError("Invalid response from server.");
        return;
      }

      localStorage.setItem("accessToken", accessToken);
      localStorage.setItem("role", user.role);
      localStorage.setItem("name", user.name);
      localStorage.setItem("userId", user.id);
      localStorage.setItem(
        "isProfileCompleted",
        String(user.isProfileCompleted !== false)
      );
      connectSocket();

      if (user.role === "USER") {
        navigate(
          user.isProfileCompleted === false
            ? "/complete-profile"
            : "/user/home",
        );

      } else if (user.role === "GOVERNMENT_EMPLOYEE") {
        navigate("/employee/home");

      } else if (user.role === "ADMIN" || user.role === "SUPER_ADMIN") {
        navigate("/admin/home");

      } else {
        setError("Invalid user role.");
      }

    } catch (err) {
      setError(
        err.response?.data?.message || "Invalid email or password"
      );
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  };

  const handleGoogleLogin = async (credentialResponse) => {
    setError("");
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);

    try {
      const user = await authenticateWithGoogle(credentialResponse.credential);
      navigate(
        user.isProfileCompleted === false
          ? "/complete-profile"
          : "/user/home",
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to sign in with Google."
      );
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">

        <Link to="/" className="login-brand" aria-label="Fixnear home">
          <span className="login-brand-icon" aria-hidden="true">F</span>
          <span>
            Fix<span className="login-brand-highlight">near</span>
          </span>
        </Link>

        <h2>Welcome Back</h2>
        <p className="login-subtitle">Login to your Fixnear account</p>

        {error && <div className="login-error">{error}</div>}

        <form onSubmit={handleLogin}>

          <div className="login-field">
            <label>Email Address</label>
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="login-field">
            <label>Password</label>
            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" disabled={loading}>
            {loading ? "Logging in..." : "Login"}
          </button>

        </form>

        <div className="google-login">
          <GoogleLogin
            onSuccess={handleGoogleLogin}
            onError={() => setError("Google sign-in failed. Please try again.")}
            useOneTap={false}
          />
        </div>

        <p className="register-link">
          Don't have an account? <Link to="/register">Register</Link>
        </p>

      </div>
    </div>
  );
};

export default Login;
