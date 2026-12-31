const { timed, withTimeout } = require("../utils/requestTiming");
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
      const ticket = await timed(req, "googleVerify", () => withTimeout(googleClient.verifyIdToken({
        idToken,
        audience: clientId,
      }), 10000));
      payload = ticket.getPayload();
    } catch (cause) {
      if (cause.name === "TimeoutError") {
        throw Object.assign(new Error("Google verification timed out"), { statusCode: 504 });
      }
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
    let account = await timed(req, "userLookup", () => User.findOne({ email }, "_id name email role isBlocked isProfileCompleted"));

    if (!account) {
      const otherAccount = await timed(req, "roleChecks", () => Promise.all([
        employeeModel.findOne({ email }).select("_id"),
        adminModel.findOne({ email }).select("_id"),
      ]));

      if (otherAccount.some(Boolean)) {
        const error = new Error("Use the existing account login for this email");
        error.statusCode = 409;
        throw error;
      }

      try {
        account = await timed(req, "accountSave", () => User.findOneAndUpdate(
          { email },
          {
            $setOnInsert: {
              notificationDue: new Date(),
              name: payload.name.trim(),
              email,
              profilepic: typeof payload.picture === "string" ? payload.picture : "",
              isProfileCompleted: false,
            },
          },
          {
            returnDocument: "after",
            upsert: true,
            runValidators: true,
            setDefaultsOnInsert: true,
          },
        ));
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

    const accessToken = await timed(req, "session", () => createAuthSession(account, res));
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
