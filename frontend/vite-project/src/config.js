import axios from "axios";
import { connectSocket } from "./socket";

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL;

if (!configuredApiBaseUrl) {
  throw new Error("VITE_API_BASE_URL must be set in the frontend environment.");
}

export const API_BASE_URL = configuredApiBaseUrl.replace(/\/+$/, "");

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

apiClient.interceptors.request.use((config) => {
  const accessToken = localStorage.getItem("accessToken");
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

let refreshRequest;

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isExpiredAccessToken =
      error.response?.status === 401 &&
      error.response?.data?.message === "Invalid or expired token";

    if (
      !isExpiredAccessToken ||
      !originalRequest ||
      originalRequest._retry ||
      !localStorage.getItem("accessToken")
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    const previousToken = localStorage.getItem("accessToken");

    try {
      if (!refreshRequest) {
        refreshRequest = axios
          .post(`${API_BASE_URL}/api/refresh`, null, {
            withCredentials: true,
            timeout: 90000,
          })
          .then((response) => response.data.accessToken)
          .finally(() => {
            refreshRequest = null;
          });
      }

      const accessToken = await refreshRequest;
      if (!accessToken) throw new Error("Missing refreshed access token");
      const currentToken = localStorage.getItem("accessToken");
      if (currentToken !== previousToken && currentToken !== accessToken) {
        return Promise.reject(error);
      }
      localStorage.setItem("accessToken", accessToken);
      connectSocket();
      originalRequest.headers.Authorization = `Bearer ${accessToken}`;
      return apiClient(originalRequest);
    } catch (refreshError) {
      // A cold start, timeout or temporary outage does not invalidate a session.
      if (refreshError.response?.status !== 401 ||
          localStorage.getItem("accessToken") !== previousToken) {
        return Promise.reject(refreshError);
      }
      localStorage.removeItem("accessToken");
      localStorage.removeItem("role");
      localStorage.removeItem("name");
      localStorage.removeItem("userId");
      localStorage.removeItem("isProfileCompleted");
      return Promise.reject(refreshError);
    }
  }
);
