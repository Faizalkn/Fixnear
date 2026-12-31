const path = require("path");
const dns = require("dns");
const mongoose = require("mongoose");

require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const connectdb = async () => {
  const connectionString =
    process.env.CONNECTION_STRING ||
    process.env.MONGODB_URI ||
    process.env.MONGO_URI;

  if (!connectionString) {
    throw new Error(
      "Database connection string is not set. Configure CONNECTION_STRING in backend/.env",
    );
  }

  if (connectionString.includes("mongodb+srv://")) {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
  }

  await mongoose.connect(connectionString, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log("Database connected");
  return mongoose.connection;
};

module.exports = connectdb;

