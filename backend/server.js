const express = require("express");
const http = require("http");
const crypto = require("crypto");
const cors = require("cors");
const helmet = require("helmet");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const errorHandler = require("./middleware/errorHandler");
const { generalLimiter } = require("./middleware/rateLimiter");
const { initVideoSignaling } = require("./services/videoSignalingService");

const path = require("path");
const fs = require("fs");

dotenv.config();
if (process.env.NODE_ENV !== "test" && fs.existsSync(path.resolve(__dirname, ".env"))) {
  dotenv.config({ path: path.resolve(__dirname, ".env"), override: true });
}

const app = express();

// Enable Trust Proxy for reverse proxies (Render, Netlify, Cloudflare, Nginx)
app.set("trust proxy", 1);

// Connect Database (Catches connection error without unhandled promise rejection)
connectDB().catch((err) => {
  console.warn("⚠️ Initial DB connection attempt deferred:", err.message);
});

// Middleware to ensure DB connection is active before servicing API requests
app.use(async (req, res, next) => {
  if (req.path.startsWith("/api") && req.path !== "/api/health" && req.path !== "/health") {
    try {
      await connectDB();
    } catch (err) {
      // Allow resilient endpoints to proceed with cached/fallback data
      console.warn("⚠️ [DB Middleware] Reconnecting in background:", err.message);
    }
  }
  next();
});

// Security Headers via Helmet
const catalogImageOrigins = (process.env.CATALOG_IMAGE_ORIGINS || '').split(',').map(value => {
  try { const url = new URL(value.trim()); return url.protocol === 'https:' && !url.username && !url.password && url.origin === value.trim() ? url.origin : null; } catch { return null; }
}).filter(Boolean);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", "data:", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", "data:", "blob:", "https://images.unsplash.com", "https://*.sslcommerz.com", 'https://*.tile.openstreetmap.org', "http://localhost:*", "http://127.0.0.1:*", "http://192.168.*:*", "http://10.*:*", ...catalogImageOrigins],
      connectSrc: ["'self'", "https://*.netlify.app", "https://medicare-rajshahi.onrender.com", "wss://medicare-rajshahi.onrender.com", "https://sandbox.sslcommerz.com", "https://securepay.sslcommerz.com", "http://localhost:*", "ws://localhost:*", 'http://127.0.0.1:*', 'ws://127.0.0.1:*', "http://192.168.*:*", "ws://192.168.*:*", "http://10.*:*", "ws://10.*:*"],
      frameSrc: ["'self'", "https://sandbox.sslcommerz.com", "https://securepay.sslcommerz.com"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'", "https://sandbox.sslcommerz.com", "https://securepay.sslcommerz.com", "http://localhost:*", "http://127.0.0.1:*", "http://192.168.*:*", "http://10.*:*"],
      upgradeInsecureRequests: process.env.NODE_ENV === "production" ? [] : null
    }
  },
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: { policy: "same-origin" },
  crossOriginResourcePolicy: { policy: "cross-origin" },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  referrerPolicy: {
    policy: "strict-origin-when-cross-origin"
  }
}));

// CORS Origin Configuration
const configuredOrigins = [
  "http://localhost:5173",
  "http://localhost:3000",
  "http://localhost:3001",
  process.env.FRONTEND_URL,
  ...(process.env.ADDITIONAL_ORIGINS ? process.env.ADDITIONAL_ORIGINS.split(",") : [])
].filter(Boolean).map(o => o.trim().replace(/\/+$/, ""));

const isPaymentGatewayCallbackRequest = (req) =>
  /^\/api\/payments\/(sslcommerz\/(success|fail|cancel|ipn)|webhook)(\/|$)/i.test(req.path || "");

const isOriginAllowed = (origin) => {
  if (!origin) return true; // Mobile apps, Postman, server-to-server curl
  if (configuredOrigins.includes(origin)) return true;
  // Allow SSLCOMMERZ sandbox and live payment gateway form-POST redirects
  if (/^https:\/\/(?:[a-zA-Z0-9-]+\.)*sslcommerz\.com$/i.test(origin)) return true;
  // Allow all Netlify deployment and deploy-preview URLs (*.netlify.app)
  if (/^https:\/\/[a-zA-Z0-9_-]+(?:--[a-zA-Z0-9_-]+)?\.netlify\.app$/.test(origin)) return true;
  // Allow all local network (LAN) IP addresses for mobile scanning & local devices
  if (/^http:\/\/(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  return false;
};

app.use(cors((req, callback) => {
  const origin = req.header("Origin");
  const commonOptions = {
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "Accept",
      "X-CSRF-Token",
      "X-Request-Id",
      "X-Session-Id",
      "x-session-id"
    ]
  };

  // Gateway & 3DS bank return POSTs carry third-party/null origins and must never trigger a 500 CORS block
  if (isPaymentGatewayCallbackRequest(req)) {
    return callback(null, { ...commonOptions, origin: true, credentials: false });
  }

  if (isOriginAllowed(origin) || process.env.NODE_ENV !== "production") {
    return callback(null, { ...commonOptions, origin: true, credentials: true });
  }

  return callback(new Error(`CORS blocked: Origin '${origin}' is not authorized by Niramoy security policy`));
}));

// Request Correlation ID & Tracing Middleware
app.use((req, res, next) => {
  const reqId = req.headers["x-request-id"] || crypto.randomUUID();
  req.id = reqId;
  res.setHeader("X-Request-Id", reqId);
  next();
});

// Cookie Parser Middleware (Zero-dependency, RFC 6265 compliant)
app.use((req, res, next) => {
  req.cookies = {};
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const pairs = cookieHeader.split(";");
    for (let i = 0; i < pairs.length; i++) {
      const pair = pairs[i].trim();
      const idx = pair.indexOf("=");
      if (idx !== -1) {
        const key = pair.substring(0, idx).trim();
        const val = pair.substring(idx + 1).trim();
        try {
          req.cookies[key] = decodeURIComponent(val);
        } catch (_) {
          req.cookies[key] = val;
        }
      }
    }
  }
  next();
});

// Body Parser
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Rate Limiting on API
app.use("/api/", generalLimiter);

// Health Check with Deep System Metrics
app.get(["/health", "/api/health"], (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  const status = dbReady ? "UP" : "DEGRADED";
  const memoryUsage = process.memoryUsage();
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    message: dbReady ? "Medicare API is running healthy" : "Database is initializing",
    database: dbReady ? "CONNECTED" : "CONNECTING",
    environment: process.env.NODE_ENV || "production",
    status,
    uptimeSeconds: Math.floor(process.uptime()),
    memory: {
      rssMb: Math.round(memoryUsage.rss / 1024 / 1024),
      heapUsedMb: Math.round(memoryUsage.heapUsed / 1024 / 1024)
    },
    version: "1.0.0",
    timestamp: new Date().toISOString()
  });
});

// API Overview
app.get("/api", (req, res) => {
  res.json({
    success: true,
    message: "Medicare Rajshahi API v1.0",
    version: "1.0.0",
    status: "Active",
    availableRoutes: [
      "/api/auth",
      "/api/doctors",
      "/api/hospitals",
      "/api/pharmacies",
      "/api/medicines",
      "/api/appointments",
      "/api/pharmacy-orders",
      "/api/prescriptions",
      "/api/payments",
      "/api/blood",
      "/api/medicine-reminders",
      "/api/ai"
    ]
  });
});

// API Routes
app.use("/api/public", require("./routes/public"));
app.use("/api/admin", require("./routes/admin"));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/hospitals", require("./routes/hospitals"));
app.use("/api/diagnostics", require("./routes/hospitals"));
app.use("/api/tests", require("./routes/tests"));
app.use("/api/doctors", require("./routes/doctors"));
app.use("/api/appointments", require("./routes/appointments"));
app.use("/api/payments", require("./routes/payments"));
app.use("/api/pharmacies", require("./routes/pharmacies"));
app.use("/api/pharmacy", require("./routes/pharmacies"));
app.use("/api/medicines", require("./routes/medicines"));
app.use("/api/medicine-reminders", require("./routes/medicineReminders"));
app.use("/api/pharmacy-orders", require("./routes/pharmacyOrders"));
app.use("/api/prescriptions", require("./routes/prescriptions"));
app.use("/api/clinical", require("./routes/clinical"));
app.use("/api/notifications", require("./routes/notifications"));
app.use("/api/ambulance", require("./routes/ambulance"));
app.use("/api/blood", require("./routes/bloodBank"));
app.use('/api/portal', require('./routes/portal'));
app.use('/api/health', require('./routes/health'));
app.use("/api/ai", require("./routes/ai"));
app.use('/api/rag', require('./routes/rag'));
app.use('/api/video-consultations', require('./routes/videoConsultationRoutes'));

// Serve local doctor images statically
app.use('/doctor-images', express.static(path.join(__dirname, '../frontend/public/doctor-images')));

// Serve Frontend Static Build if present (Single Fullstack Deployment)
const frontendDist = path.join(__dirname, "../frontend/dist");
if (fs.existsSync(frontendDist)) {
  console.log(`[Static] Serving frontend from ${frontendDist}`);
  app.use(express.static(frontendDist));

  // For any non-API GET route, serve index.html for SPA client-side routing
  app.get("*", (req, res, next) => {
    if (req.originalUrl.startsWith("/api") || req.originalUrl.startsWith("/health")) {
      return next();
    }
    res.sendFile(path.join(frontendDist, "index.html"));
  });
} else {
  // If frontend dist is not built, provide root JSON info
  app.get("/", (req, res) => {
    res.json({
      success: true,
      service: "Niramoy / Medicare Rajshahi Healthcare API",
      status: "Operational",
      version: "1.0.0",
      message: "Welcome to Medicare Rajshahi Backend API. Build the frontend to serve the UI here.",
      health: "/health",
      api: "/api"
    });
  });
}

// 404 handler for unknown API routes
app.use("/api/*", (req, res) => {
  res.status(404).json({ success: false, message: `API Route ${req.originalUrl} not found`, code: "NOT_FOUND" });
});

// Fallback 404 handler
app.use("*", (req, res) => {
  if (fs.existsSync(frontendDist)) {
    return res.sendFile(path.join(frontendDist, "index.html"));
  }
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found`, code: "NOT_FOUND" });
});

// Centralized Error Handler — MUST be last
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
const server = http.createServer(app);
initVideoSignaling(server);

const { startExpiryMonitorScheduler, stopExpiryMonitorScheduler } = require("./jobs/expiryMonitorScheduler");

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`
  ╔═══════════════════════════════════════╗
  ║   Medicare Rajshahi Backend API       ║
  ║   Port: ${PORT}                          ║
  ║   Environment: ${(process.env.NODE_ENV || "development").padEnd(12)}    ║
  ╚═══════════════════════════════════════╝
  `);
    startExpiryMonitorScheduler();
  });

  // Graceful Shutdown Handlers (Zero-downtime rolling restart compatibility)
  const handleGracefulShutdown = (signal) => {
    console.log(`\n🛑 Received ${signal}. Starting graceful shutdown...`);
    stopExpiryMonitorScheduler();
    if (server) {
      server.close(async () => {
        console.log("🔒 HTTP server closed.");
        try {
          await mongoose.connection.close(false);
          console.log("📦 MongoDB connection closed cleanly.");
          process.exit(0);
        } catch (err) {
          console.error("❌ Error closing MongoDB connection:", err);
          process.exit(1);
        }
      });
      setTimeout(() => {
        console.error("⚠️ Graceful shutdown timed out. Forcing exit.");
        process.exit(1);
      }, 10000).unref();
    } else {
      process.exit(0);
    }
  };

  process.on("SIGTERM", () => handleGracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => handleGracefulShutdown("SIGINT"));
}

module.exports = app;
module.exports.server = server;
