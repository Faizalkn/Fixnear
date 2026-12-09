const bcrypt = require("bcrypt");
const Admin = require("./models/adminModel");
const connectDB = require("./config/dbConnection");

const createAdmin = async () => {
  try {
    await connectDB();

    const hashedPassword = await bcrypt.hash("Admin@123456", 10);

    const admin = new Admin({
      name: "FixNear Super Admin",
      email: "admin@fixnear.com",
      phone: "9876543210",
      password: hashedPassword,
      role: "SUPER_ADMIN"
    });

    await admin.save();

    console.log("Admin created successfully");
    process.exit(0);

  } catch (error) {
    console.log(error.message);
    process.exit(1);
  }
};

createAdmin();