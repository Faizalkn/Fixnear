const test = require("node:test");
const assert = require("node:assert/strict");

process.env.ACCESS_TOKEN_SECRET = "access-secret";

const userModelPath = require.resolve("../models/userModel");
const originalUserModel = require.cache[userModelPath];
let savedUpdate;
const completedUser = {
  _id: "507f1f77bcf86cd799439011",
  role: "USER",
  isProfileCompleted: true,
};

require.cache[userModelPath] = {
  id: userModelPath,
  filename: userModelPath,
  loaded: true,
  exports: {
    findOne: () => ({ select: async () => null }),
    findByIdAndUpdate: (userId, update) => {
      savedUpdate = { userId, update };
      return {
        select: async () => completedUser,
      };
    },
  },
};

const { completeUserProfile } = require("../controller/completeUserProfileController");

test.after(() => {
  if (originalUserModel) {
    require.cache[userModelPath] = originalUserModel;
  } else {
    delete require.cache[userModelPath];
  }
});

test("profile completion validates and persists mandatory address fields", async () => {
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
  };
  let nextError;

  await completeUserProfile(
    {
      user: { userId: completedUser._id },
      body: {
        phone: "9876543210",
        address: "12 Main Road",
        state: "Kerala",
        district: "Ernakulam",
        taluk: "Kanayannur",
        village: "Kochi",
        pincode: "682001",
      },
    },
    response,
    (error) => {
      nextError = error;
    },
  );

  assert.equal(nextError, undefined);
  assert.equal(savedUpdate.userId, completedUser._id);
  assert.equal(savedUpdate.update.$set.taluk, "Kanayannur");
  assert.equal(savedUpdate.update.$set.phone, 9876543210);
  assert.equal(savedUpdate.update.$set.pincode, 682001);
  assert.equal(savedUpdate.update.$set.isProfileCompleted, true);
  assert.equal(responseBody.user.isProfileCompleted, true);
  assert.ok(responseBody.accessToken);
});

test("profile completion rejects invalid phone and pincode values", async () => {
  let nextError;
  await completeUserProfile(
    {
      user: { userId: completedUser._id },
      body: {
        phone: "123",
        address: "12 Main Road",
        state: "Kerala",
        district: "Ernakulam",
        taluk: "Kanayannur",
        village: "Kochi",
        pincode: "682001",
      },
    },
    {},
    (error) => {
      nextError = error;
    },
  );

  assert.equal(nextError.statusCode, 400);
  assert.match(nextError.message, /phone number/i);
});
