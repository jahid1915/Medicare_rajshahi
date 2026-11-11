#!/usr/bin/env node
/**
 * Niramoy Healthcare - Local passwords.md Synchronizer
 * Inspects the live MongoDB database and updates the local-only passwords.md file
 * with all registered user records, roles, and password statuses (HASHED vs OTP-only).
 */

require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const { syncPasswordsMarkdownFile, PASSWORDS_FILE_PATH } = require("../services/passwordsFileSync");

async function run() {
  if (!process.env.MONGO_URI) {
    console.error("❌ MONGO_URI is missing in backend/.env");
    process.exit(1);
  }

  const maskedUri = process.env.MONGO_URI.replace(/\/\/([^:]+):([^@]+)@/, "//***:***@");
  console.log(`Connecting to MongoDB (${maskedUri})...`);

  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  console.log("Connected to database. Inspecting registered users...");

  const success = await syncPasswordsMarkdownFile();
  if (success) {
    console.log(`✅ Successfully updated local account inventory in: ${PASSWORDS_FILE_PATH}`);
  } else {
    console.error("❌ Failed to update passwords.md");
    process.exitCode = 1;
  }

  await mongoose.disconnect();
}

if (require.main === module) {
  run().catch(err => {
    console.error("Sync error:", err.message);
    process.exit(1);
  });
}

module.exports = run;
