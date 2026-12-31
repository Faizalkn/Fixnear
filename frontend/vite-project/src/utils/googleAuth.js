import { apiClient } from "../config";

export const authenticateWithGoogle = async (credential) => {
  if (!credential) {
    throw new Error("Google did not return an ID token.");
  }

  const { data } = await apiClient.post("/api/google-login", { credential }, { timeout: 120000 });
  const { accessToken, user } = data;

  if (!accessToken || user?.role !== "USER" || !user.id) {
    throw new Error("Invalid response from server.");
  }

  localStorage.setItem("accessToken", accessToken);
  localStorage.setItem("role", user.role);
  localStorage.setItem("name", user.name);
  localStorage.setItem("userId", user.id);
  localStorage.setItem(
    "isProfileCompleted",
    String(user.isProfileCompleted !== false),
  );
  return user;
};
