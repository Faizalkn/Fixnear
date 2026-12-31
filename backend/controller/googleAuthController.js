const { sendWelcomeEmail } = require("../utils/emailService");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/userModel");
const employeeModel = require("../models/govEmployeeModel");
const adminModel = require("../models/adminModel");
const createAuthSession = require("../utils/createAuthSession");

const googleClient = new OAuth2Client();

const googleLogin = async (req, res, next) => {
  try {
    const idToken = req.body?.credential;
    const clientId = process.env.GOOGLE_CLIENT_ID;

    if (!clientId) {
      const error = new Error("Google authentication is not configured");
      error.statusCode = 500;
      throw error;
    }

    if (typeof idToken !== "string" || !idToken) {
      const error = new Error("Google ID token is required");
      error.statusCode = 400;
      throw error;
    }

    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: clientId,
      });
      payload = ticket.getPayload();
    } catch {
      console.error("Google ID token verification failed");
      const error = new Error("Google authentication failed");
      error.statusCode = 401;
      throw error;
    }

    if (
      !payload ||
      typeof payload.email !== "string" ||
      payload.email_verified !== true ||
      typeof payload.name !== "string" ||
      !payload.name.trim()
    ) {
      const error = new Error(
        "Google account must provide a verified email and name",
      );
      error.statusCode = 401;
      throw error;
    }

    const email = payload.email.trim().toLowerCase();
    let account = await User.findOne({ email });

    if (!account) {
      const otherAccount = await Promise.all([
        employeeModel.findOne({ email }).select("_id"),
        adminModel.findOne({ email }).select("_id"),
      ]);

      if (otherAccount.some(Boolean)) {
        const error = new Error("Use the existing account login for this email");
        error.statusCode = 409;
        throw error;
      }

      try {
        const result = await User.findOneAndUpdate(
          { email },
          {
            $setOnInsert: {
              name: payload.name.trim(),
              email,
              profilepic: typeof payload.picture === "string" ? payload.picture : "",
              isProfileCompleted: false,
            },
          },
          {
            new: true,
            includeResultMetadata: true,
            upsert: true,
            runValidators: true,
            setDefaultsOnInsert: true,
          },
        );
        account = result.value;
        if (result.lastErrorObject?.upserted) sendWelcomeEmail(account);
      } catch (error) {
        if (error.code !== 11000) {
          throw error;
        }
        account = await User.findOne({ email });
        if (!account) {
          throw error;
        }
      }
    }

    if (account.isBlocked) {
      const error = new Error("This account is currently disabled");
      error.statusCode = 403;
      throw error;
    }

    const accessToken = await createAuthSession(account, res);
    return res.status(200).json({
      success: true,
      accessToken,
      user: {
        id: account._id,
        name: account.name,
        email: account.email,
        role: account.role,
        isProfileCompleted: account.isProfileCompleted !== false,
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = { googleLogin };
