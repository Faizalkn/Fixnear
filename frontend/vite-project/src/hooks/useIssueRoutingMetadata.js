import { useEffect, useState } from "react";
import { apiClient } from "../config";

export const useIssueRoutingMetadata = () => {
  const [metadata, setMetadata] = useState({
    departments: [],
    categories: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    apiClient
      .get("/api/metadata/issue-routing")
      .then((response) => {
        if (!Array.isArray(response.data.departments) ||
            !Array.isArray(response.data.categories)) {
          throw new Error("The server returned invalid routing data.");
        }

        if (active) setMetadata(response.data);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              requestError.message ||
              "Unable to load department and category options."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return { ...metadata, loading, error };
};
