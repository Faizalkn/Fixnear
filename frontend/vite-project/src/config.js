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

    try {
      if (!refreshRequest) {
        refreshRequest = axios
          .post(`${API_BASE_URL}/api/refresh`, null, {
            withCredentials: true,
          })
          .then((response) => response.data.accessToken)
          .finally(() => {
            refreshRequest = null;
          });
      }

      const accessToken = await refreshRequest;
      localStorage.setItem("accessToken", accessToken);
      connectSocket();
      originalRequest.headers.Authorization = `Bearer ${accessToken}`;
      return apiClient(originalRequest);
    } catch (refreshError) {
      localStorage.removeItem("accessToken");
      localStorage.removeItem("role");
      localStorage.removeItem("name");
      localStorage.removeItem("userId");
      return Promise.reject(refreshError);
    }
  }
);
