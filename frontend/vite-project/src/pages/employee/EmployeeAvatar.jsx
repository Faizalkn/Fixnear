import { useEffect, useState } from "react";
import { apiClient } from "../../config";

const EmployeeAvatar = ({ name, className = "employee-avatar" }) => {
  const [imageUrl, setImageUrl] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const refreshPhoto = () => setRefreshKey((key) => key + 1);
    window.addEventListener("fixnear-employee-profile-updated", refreshPhoto);
    return () =>
      window.removeEventListener(
        "fixnear-employee-profile-updated",
        refreshPhoto
      );
  }, []);

  useEffect(() => {
    let active = true;
    let objectUrl;

    apiClient
      .get("/api/employee/profile/photo", { responseType: "blob" })
      .then((response) => {
        objectUrl = URL.createObjectURL(response.data);
        if (active) setImageUrl(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      })
      .catch((error) => {
        if (error.response?.status !== 404) {
          console.error("Unable to load employee profile photo:", error);
        }
        if (active) setImageUrl("");
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [refreshKey]);

  return (
    <span className={className}>
      {imageUrl ? (
        <img src={imageUrl} alt={`${name || "Employee"} profile`} />
      ) : (
        (name || "Employee").charAt(0).toUpperCase()
      )}
    </span>
  );
};

export default EmployeeAvatar;
