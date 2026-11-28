const connectToDatabase = require("../lib/mongodb");

/**
 * Standard database connection wrapper compatible with Express
 * and cloud Node.js hosting environments.
 */
const connectDB = async () => {
  return await connectToDatabase();
};

module.exports = connectDB;
