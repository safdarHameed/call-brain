/**
 * Script to create an initial admin user in the database.
 *
 * Usage:
 *   ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='a-strong-password' node create_admin_user.js
 *
 * The database connection is read from MONGODB_URI in your .env file.
 */

require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const { MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

const userSchema = new mongoose.Schema({
  email: String,
  passwordHash: String,
  role: String,
  isActive: Boolean,
  emailVerified: Boolean,
});

const User = mongoose.model("User", userSchema);

async function createAdmin() {
  const email = ADMIN_EMAIL.trim().toLowerCase();

  const existing = await User.findOne({ email });
  if (existing) {
    console.error(`A user with email ${email} already exists.`);
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);

  const admin = new User({
    email,
    passwordHash,
    role: "admin",
    isActive: true,
    emailVerified: true,
  });

  await admin.save();
  console.log("Admin user created:", email);
  process.exit(0);
}

if (!MONGODB_URI || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error(
    "Missing configuration. Set MONGODB_URI in .env and pass ADMIN_EMAIL and ADMIN_PASSWORD as environment variables."
  );
  process.exit(1);
}

mongoose
  .connect(MONGODB_URI)
  .then(() => createAdmin())
  .catch((err) => {
    console.error("Failed to create admin user:", err.message);
    process.exit(1);
  });
