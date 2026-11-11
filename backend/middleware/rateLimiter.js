const rateLimit = require("express-rate-limit");

const safeKeyGenerator = (req) => {
  return (
    req.ip ||
    req.headers["x-forwarded-for"] ||
    req.socket?.remoteAddress ||
    "127.0.0.1"
  );
};

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300,
  keyGenerator: safeKeyGenerator,
  validate: { trustProxy: false, xForwardedForHeader: false },
  message: { success: false, message: "Too many requests, please try again later.", code: "RATE_LIMITED" }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30, // Strict limit for login/register
  keyGenerator: safeKeyGenerator,
  validate: { trustProxy: false, xForwardedForHeader: false },
  message: { success: false, message: "Too many auth attempts, please try again later.", code: "RATE_LIMITED" }
});

const paymentLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 20,
  keyGenerator: safeKeyGenerator,
  validate: { trustProxy: false, xForwardedForHeader: false },
  message: { success: false, message: "Too many payment requests.", code: "RATE_LIMITED" }
});

module.exports = { generalLimiter, authLimiter, paymentLimiter };
