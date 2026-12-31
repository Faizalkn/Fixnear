const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const mongoose = require("mongoose");

mongoose.set("autoIndex", false);
const User = require("../models/userModel");

const migrate = async () => {
  if (!process.env.CONNECTION_STRING) {
    throw new Error("CONNECTION_STRING environment variable is not set");
  }

  await mongoose.connect(process.env.CONNECTION_STRING);
  const indexes = await User.collection.indexes();
  const phoneIndex = indexes.find(
    (index) =>
      Object.keys(index.key).length === 1 &&
      index.key.phone === 1 &&
      (index.unique !== true || index.sparse !== true),
  );

  if (phoneIndex) {
    await User.collection.dropIndex(phoneIndex.name);
  }

  await User.collection.createIndex(
    { phone: 1 },
    { unique: true, sparse: true, name: "phone_1" },
  );
};

migrate()
  .then(() => console.log("Google login phone index migration completed"))
  .catch((error) => {
    console.error("Google login phone index migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
