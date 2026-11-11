const connectToDatabase = require("../lib/mongodb");

/**
 * Standard database connection wrapper compatible with both
 * traditional Node.js servers (Express) and Vercel serverless environments.
 */
const connectDB = async () => {
  return await connectToDatabase();
};

module.exports = connectDB;
