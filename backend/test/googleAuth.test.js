const test = require("node:test");
const assert = require("node:assert/strict");
const { OAuth2Client } = require("google-auth-library");
const jwt = require("jsonwebtoken");

process.env.GOOGLE_CLIENT_ID = "google-client-id";
process.env.ACCESS_TOKEN_SECRET = "access-secret";
process.env.REFRESH_TOKEN_SECRET = "refresh-secret";

const savedModules = new Map();
const replaceModule = (request, exports) => {
  const resolved = require.resolve(request);
  savedModules.set(resolved, require.cache[resolved]);
  require.cache[resolved] = {
    id: resolved,
    filename: resolved,
    loaded: true,
    exports,
  };
};

const welcomeRecipients = [];
replaceModule("../utils/emailService", {
  sendWelcomeEmail: (account) => welcomeRecipients.push(account.email),
});
const createdUsers = [];
let existingUser = null;
let googlePayload = {
  email: "Person@Example.com",
  email_verified: true,
  name: "Verified Person",
  picture: "https://lh3.googleusercontent.com/profile",
};
const existingAccount = {
  _id: "google-user-id",
  name: "Verified Person",
  email: "person@example.com",
  role: "USER",
  isProfileCompleted: false,
};
const userModel = {
  findOne: async () => existingUser,
  findOneAndUpdate: async (filter, update, options) => {
    assert.equal(options.includeResultMetadata, true);
    createdUsers.push({ filter, update });
    return { value: existingAccount, lastErrorObject: { upserted: existingAccount._id } };
  },
};

replaceModule("../models/userModel", userModel);
replaceModule("../models/govEmployeeModel", {
  findOne: () => ({ select: async () => null }),
});
replaceModule("../models/adminModel", {
  findOne: () => ({ select: async () => null }),
});
replaceModule("../models/sessionModel", {
  create: async () => undefined,
});

const originalVerifyIdToken = OAuth2Client.prototype.verifyIdToken;
OAuth2Client.prototype.verifyIdToken = async ({ idToken, audience }) => {
  assert.equal(idToken, "verified-token");
  assert.equal(audience, process.env.GOOGLE_CLIENT_ID);
  return { getPayload: () => googlePayload };
};

const { googleLogin } = require("../controller/googleAuthController");

test.after(() => {
  OAuth2Client.prototype.verifyIdToken = originalVerifyIdToken;
  for (const [resolved, cachedModule] of savedModules) {
    if (cachedModule) {
      require.cache[resolved] = cachedModule;
    } else {
      delete require.cache[resolved];
    }
  }
});

test("Google login creates an incomplete user from verified identity and issues a session", async () => {
  let responseBody;
  let cookie;
  const response = {
    statusCode: 0,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    },
    cookie(name, value) {
      cookie = { name, value };
    },
  };
  let nextError;

  await googleLogin(
    { body: { credential: "verified-token" } },
    response,
    (error) => {
      nextError = error;
    },
  );

  assert.equal(nextError, undefined);
  assert.equal(response.statusCode, 200);
  assert.equal(createdUsers.length, 1);
  assert.deepEqual(welcomeRecipients, ["person@example.com"]);
  assert.equal(createdUsers[0].filter.email, "person@example.com");
  assert.equal(createdUsers[0].update.$setOnInsert.name, "Verified Person");
  assert.equal(
    createdUsers[0].update.$setOnInsert.profilepic,
    "https://lh3.googleusercontent.com/profile",
  );
  assert.equal(createdUsers[0].update.$setOnInsert.isProfileCompleted, false);
  assert.equal(responseBody.user.isProfileCompleted, false);
  assert.ok(responseBody.accessToken);
  assert.equal(cookie.name, "refreshToken");
});

test("Google login rejects a missing ID token", async () => {
  let nextError;
  await googleLogin(
    { body: {} },
    {},
    (error) => {
      nextError = error;
    },
  );
  assert.equal(nextError.statusCode, 400);
});

test("Google login reuses an existing account instead of creating a duplicate", async () => {
  existingUser = existingAccount;
  let responseBody;
  const response = {
    status(code) {
      assert.equal(code, 200);
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    },
    cookie() {},
  };

  await googleLogin(
    { body: { credential: "verified-token" } },
    response,
    (error) => {
      throw error;
    },
  );

  assert.equal(createdUsers.length, 1);
  assert.deepEqual(welcomeRecipients, ["person@example.com"]);
  assert.equal(responseBody.user.id, existingAccount._id);
  assert.equal(responseBody.user.isProfileCompleted, false);
});

test("Google login rejects an email that Google has not verified", async () => {
  googlePayload = { ...googlePayload, email_verified: false };
  let nextError;

  await googleLogin(
    { body: { credential: "verified-token" } },
    {},
    (error) => {
      nextError = error;
    },
  );

  assert.equal(nextError.statusCode, 401);
  googlePayload = { ...googlePayload, email_verified: true };
});

test("profile completion claims block access to user routes until completion", async () => {
  const validateToken = require("../middleware/validateToken");
  const token = jwt.sign(
    {
      userId: "507f1f77bcf86cd799439011",
      role: "USER",
      isProfileCompleted: false,
    },
    process.env.ACCESS_TOKEN_SECRET,
  );
  const runMiddleware = (path) =>
    new Promise((resolve) => {
      validateToken(
        { headers: { authorization: `Bearer ${token}` }, path },
        {},
        resolve,
      );
    });

  const blockedError = await runMiddleware("/user/home");
  assert.equal(blockedError.statusCode, 403);
  assert.match(blockedError.message, /complete your profile/i);
  assert.equal(await runMiddleware("/userprofile/complete"), undefined);
});
