const dns = require("dns");
try { dns.setDefaultResultOrder("ipv4first"); } catch (_) {}
const mongoose = require("mongoose");

/**
 * Global is used here to maintain a cached connection across hot-reloads
 * in development and across serverless function invocations on Vercel.
 */
let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null, lastAttempt: 0 };
}

async function connectToDatabase(retries = 3) {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error("❌ MONGO_URI environment variable is not defined");
  }

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  // If already connecting, return existing promise
  if (mongoose.connection.readyState === 2 && cached.promise) {
    try {
      cached.conn = await cached.promise;
      return cached.conn;
    } catch (_) {}
  }

  const opts = {
    bufferCommands: false,
    maxPoolSize: 15,
    minPoolSize: 1,
    serverSelectionTimeoutMS: 30000,
    connectTimeoutMS: 30000,
    socketTimeoutMS: 60000,
    family: 4
  };

  let lastErr = null;
  for (let attempt = 1; attempt <= Math.max(retries, 5); attempt++) {
    try {
      cached.promise = mongoose.connect(uri, opts);
      const conn = await cached.promise;
      cached.conn = conn;
      console.log(`✅ [MongoDB Atlas Connected] Host: ${conn.connection.host} | DB: ${conn.connection.name}`);
      return conn;
    } catch (err) {
      lastErr = err;
      cached.promise = null;
      console.warn(`⚠️ [MongoDB Connect Attempt ${attempt}/${retries} Failed]: ${err.message}`);
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 1200));
      }
    }
  }

  throw lastErr;
}

module.exports = connectToDatabase;

