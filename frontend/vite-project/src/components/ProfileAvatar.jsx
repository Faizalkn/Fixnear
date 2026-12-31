import { useEffect, useState } from "react";
import { apiClient } from "../config";

const ProfileAvatar = ({ name, className }) => {
  const [imageUrl, setImageUrl] = useState("");

  useEffect(() => {
    let active = true;
    let objectUrl;

    apiClient
      .get("/api/userprofile")
      .then((profileResponse) => {
        const profilePicture = profileResponse.data.profilepic;
        if (
          typeof profilePicture === "string" &&
          /^https:\/\/(?:[^/]+\.)?googleusercontent\.com\//i.test(profilePicture)
        ) {
          if (active) setImageUrl(profilePicture);
          return null;
        }

        return apiClient.get("/api/userprofile/photo", {
          responseType: "blob",
        });
      })
      .then((response) => {
        if (!response) return;
        objectUrl = URL.createObjectURL(response.data);
        if (active) {
          setImageUrl(objectUrl);
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      })
      .catch((error) => {
        if (error.response?.status !== 404) {
          console.error("Unable to load profile photo:", error);
        }
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, []);

  return (
    <div className={className}>
      {imageUrl ? (
        <img src={imageUrl} alt={`${name || "User"} profile`} />
      ) : (
        (name || "User").charAt(0).toUpperCase()
      )}
    </div>
  );
};

export default ProfileAvatar;
