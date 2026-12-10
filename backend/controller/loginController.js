
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const userModel = require("../models/userModel");
const employeeModel = require("../models/govEmployeeModel");
const adminModel = require("../models/adminModel");
const Session = require("../models/sessionModel");
const AdminActivity = require("../models/adminActivityModel");

const loginPostData = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      const error = new Error("Email and password are required");
      error.statusCode = 400;
      throw error;
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Find account
    let account = await userModel.findOne({
      email: normalizedEmail
    });

    if (!account) {
      account = await employeeModel.findOne({
        email: normalizedEmail
      });
    }

    if (!account) {
      account = await adminModel.findOne({
        email: normalizedEmail
      });
    }

    if (!account || !account.password) {
      const error = new Error("Invalid credentials");
      error.statusCode = 401;
      throw error;
    }

    if (account.isBlocked === true || account.isActive === false) {
      const error = new Error("This account is currently disabled");
      error.statusCode = 403;
      throw error;
    }

    if (
      account.role === "GOVERNMENT_EMPLOYEE" &&
      account.isVerified === false
    ) {
      const error = new Error("Your employee account is awaiting admin verification");
      error.statusCode = 403;
      throw error;
    }

    // Verify password
    const isMatch = await bcrypt.compare(
      password,
      account.password
    );

    if (!isMatch) {
      const error = new Error("Invalid credentials");
      error.statusCode = 401;
      throw error;
    }

    // Check employee approval
    // if (
    //   account.role === "GOVERNMENT_EMPLOYEE" &&
    //   account.verificationStatus !== "APPROVED"
    // ) {
    //   const error = new Error(
    //     "Your account is not approved yet"
    //   );
    //   error.statusCode = 403;
    //   throw error;
    // }

    // Generate session ID
    const sessionId = crypto.randomUUID();

    // Access token
    const accessToken = jwt.sign(
      {
        userId: account._id,
        role: account.role
      },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: "15m" }
    );

    // Refresh token
    const refreshToken = jwt.sign(
      {
        userId: account._id,
        role: account.role,
        sessionId,
        tokenType: "refresh"
      },
      process.env.REFRESH_TOKEN_SECRET,
      { expiresIn: "7d" }
    );

    // Hash refresh token
    const refreshTokenHash = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");

    // Store session
    await Session.create({
      userId: account._id,
      role: account.role,
      sessionId,
      refreshTokenHash,
      expiresAt: new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000
      )
    });

    if (["ADMIN", "SUPER_ADMIN"].includes(account.role)) {
      await AdminActivity.create({
        adminId: account._id,
        action: "Admin login",
        entityType: "Admin",
        entityId: account._id,
      }).catch((activityError) => {
        console.error("Unable to record admin login activity:", activityError.message);
      });
    }

    // Store cookie
    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/"
    });

    return res.status(200).json({
      success: true,
      message: "Login successful",
      accessToken,
      user: {
        id: account._id,
        name: account.name,
        email: account.email,
        role: account.role
      }
    });

  } catch (error) {
    next(error);
  }
};

const refreshTokenPostData = async (req, res, next) => {
  try {
    const refreshCookie = req.headers.cookie
      ?.split(";")
      .map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith("refreshToken="));
    const refreshToken = refreshCookie?.slice("refreshToken=".length);

    if (!refreshToken) {
      const error = new Error("Please log in again");
      error.statusCode = 401;
      throw error;
    }

    let decoded;
    try {
      decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
    } catch {
      const error = new Error("Please log in again");
      error.statusCode = 401;
      throw error;
    }

    if (
      typeof decoded === "string" ||
      decoded.tokenType !== "refresh" ||
      !decoded.userId ||
      !decoded.sessionId ||
      !decoded.role
    ) {
      const error = new Error("Please log in again");
      error.statusCode = 401;
      throw error;
    }

    const refreshTokenHash = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");
    const session = await Session.findOne({
      sessionId: decoded.sessionId,
      userId: decoded.userId,
      refreshTokenHash,
      expiresAt: { $gt: new Date() },
      isRevoked: false,
    });

    if (!session) {
      const error = new Error("Please log in again");
      error.statusCode = 401;
      throw error;
    }

    const accessToken = jwt.sign(
      { userId: decoded.userId, role: decoded.role },
      process.env.ACCESS_TOKEN_SECRET,
      { expiresIn: "15m" }
    );

    return res.status(200).json({ success: true, accessToken });
  } catch (error) {
    next(error);
  }
};

const logoutPostData = async (req, res, next) => {
  try {
    const refreshCookie = req.headers.cookie
      ?.split(";")
      .map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith("refreshToken="));
    const refreshToken = refreshCookie?.slice("refreshToken=".length);

    if (refreshToken) {
      let decoded;

      try {
        decoded = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
      } catch (error) {
        if (
          !["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(
            error.name
          )
        ) {
          throw error;
        }
      }

      if (
        decoded &&
        typeof decoded !== "string" &&
        decoded.tokenType === "refresh" &&
        decoded.userId &&
        decoded.sessionId
      ) {
        const refreshTokenHash = crypto
          .createHash("sha256")
          .update(refreshToken)
          .digest("hex");

        await Session.updateOne(
          {
            sessionId: decoded.sessionId,
            userId: decoded.userId,
            refreshTokenHash,
            isRevoked: false,
          },
          { $set: { isRevoked: true } }
        );
      }
    }

    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });

    return res.status(200).json({ success: true, message: "Logged out" });
  } catch (error) {
    return next(error);
  }
};

module.exports = { loginPostData, refreshTokenPostData, logoutPostData };
