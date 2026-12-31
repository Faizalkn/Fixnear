const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const Session = require("../models/sessionModel");

const createAuthSession = async (account, res) => {
  const sessionId = crypto.randomUUID();
  const isProfileCompleted =
    account.role !== "USER" || account.isProfileCompleted !== false;
  const accessToken = jwt.sign(
    { userId: account._id, role: account.role, isProfileCompleted },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: "15m" },
  );
  const refreshToken = jwt.sign(
    {
      userId: account._id,
      role: account.role,
      isProfileCompleted,
      sessionId,
      tokenType: "refresh",
    },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: "7d" },
  );
  const refreshTokenHash = crypto
    .createHash("sha256")
    .update(refreshToken)
    .digest("hex");

  await Session.create({
    userId: account._id,
    role: account.role,
    sessionId,
    refreshTokenHash,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });

  return accessToken;
};

module.exports = createAuthSession;
