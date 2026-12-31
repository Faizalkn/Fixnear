const frontendOrigin = (process.env.FRONTEND_URL || "http://localhost:5173")
  .trim().replace(/\/+$/, "");

// Render's separate frontend and API hosts are cross-site cookie contexts.
function refreshCookieOptions() {
  const secure = process.env.NODE_ENV === "production" ||
    process.env.RENDER === "true" || frontendOrigin.startsWith("https://");
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    partitioned: secure,
    path: "/",
  };
}

function checkSessionOrigin(req, res, next) {
  const origin = req.headers.origin;
  if (origin !== undefined && origin !== frontendOrigin) {
    return res.status(403).json({ message: "Untrusted session origin" });
  }
  next();
}

module.exports = { frontendOrigin, refreshCookieOptions, checkSessionOrigin };
