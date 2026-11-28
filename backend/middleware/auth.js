const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Session = require("../models/Session");
const { errorResponse } = require("../utils/responseHelper");

/**
 * Extract token and source (Bearer header vs HttpOnly Cookie)
 */
const getAuthToken = (req) => {
  // 1. Authorization: Bearer <token>
  const authHeader = req.headers && req.headers.authorization;
  if (authHeader && typeof authHeader === "string") {
    const match = authHeader.match(/^Bearer\s+([^\s]+)$/i);
    if (match) return { token: match[1], source: "header" };
  }

  // 2. Cookie fallback: niramoy_jwt or token
  if (req.cookies && (req.cookies.niramoy_jwt || req.cookies.token)) {
    return { token: req.cookies.niramoy_jwt || req.cookies.token, source: "cookie" };
  }

  return { token: null, source: null };
};

const getBearerToken = (req) => {
  const { token } = getAuthToken(req);
  return token;
};

const loadCurrentUser = async (decoded) => {
  const userId = decoded && (decoded.id || decoded._id);
  if (!userId) return null;
  return User.findById(userId)
    .select("_id name email phone role hospital_id pharmacy_id is_active is_verified must_change_password +admin_session_version")
    .lean();
};

/**
 * Verify JWT token from Authorization header OR secure httpOnly cookie.
 * Enforces anti-CSRF check on state-mutating requests when authenticated via cookies.
 */
const protect = async (req, res, next) => {
  const { token, source } = getAuthToken(req);

  if (!token) {
    return errorResponse(res, "Authentication required", 401, "NO_TOKEN");
  }

  // Anti-CSRF protection for cookie-based authentication on state-mutating requests
  if (source === "cookie" && ["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    const csrfHeader = req.headers && (req.headers["x-requested-with"] || req.headers["x-csrf-token"]);
    if (!csrfHeader) {
      return errorResponse(res, "CSRF verification failed: Missing required anti-CSRF request header", 403, "CSRF_TOKEN_REQUIRED");
    }
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await loadCurrentUser(decoded);
    if (!user) {
      return errorResponse(res, "Authentication required", 401, "ACCOUNT_NOT_FOUND");
    }
    if (!user.is_active) {
      return errorResponse(res, "This account has been deactivated", 403, "ACCOUNT_DISABLED");
    }
    if (decoded.isAdmin && decoded.sessionVersion !== (user.admin_session_version || 0)) {
      return errorResponse(res, 'Admin session revoked', 401, 'SESSION_REVOKED');
    }

    // Tab-bound session verification if session_id is provided in token or header
    const sessionId = decoded.sessionId || (req.headers && req.headers['x-session-id']);
    if (sessionId) {
      const session = await Session.findOne({ session_id: sessionId });
      if (session) {
        if (session.is_revoked) {
          return errorResponse(res, "This session has been signed out or revoked", 401, "SESSION_REVOKED");
        }
        if (session.expires_at && session.expires_at < new Date()) {
          return errorResponse(res, "Session has expired. Please sign in again.", 401, "SESSION_EXPIRED");
        }
        session.last_activity_at = new Date();
        session.save().catch(() => {});
        req.session = session;
      }
    }

    req.auth = decoded;

    req.user = {
      ...user,
      id: user._id.toString(),
      _id: user._id
    };
    return next();
  } catch (err) {
    return next(err); // Let errorHandler handle JWT errors
  }
};

/**
 * Optional auth — attaches user if token present, but does not block
 * Useful for routes that work both publicly and with extra data for logged-in users
 */
const optionalAuth = async (req, res, next) => {
  const { token } = getAuthToken(req);
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await loadCurrentUser(decoded);
    if (user && user.is_active) {
      req.user = { ...user, id: user._id.toString(), _id: user._id };
    }
  } catch (_) {
    // Invalid token — proceed as unauthenticated
  }
  return next();
};

/**
 * Role-based access control
 * Usage: authorize("super_admin", "hospital_admin")
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return errorResponse(
        res,
        `Access denied. Requires one of: ${roles.join(", ")}`,
        403,
        "FORBIDDEN"
      );
    }
    next();
  };
};

/**
 * Hospital admin can only access their own hospital
 */
const ownHospitalOnly = (req, res, next) => {
  if (req.user.role === "super_admin") return next(); // super admin bypasses
  const requestedHospitalId = req.params.hospitalId || req.params.id || req.body.hospital_id;
  if (
    ["hospital_admin", "hospital_management"].includes(req.user.role) &&
    (!req.user.hospital_id || !requestedHospitalId || req.user.hospital_id.toString() !== requestedHospitalId.toString())
  ) {
    return errorResponse(res, "You can only manage your own hospital", 403, "WRONG_HOSPITAL");
  }
  next();
};

/**
 * Pharmacy owner can only access their own pharmacy
 */
const ownPharmacyOnly = (req, res, next) => {
  if (req.user.role === "super_admin") return next();
  const requestedPharmacyId = req.params.pharmacyId || req.params.id || req.body.pharmacy_id;
  if (
    ["pharmacy_owner", "pharmacist"].includes(req.user.role) &&
    (!req.user.pharmacy_id || !requestedPharmacyId || req.user.pharmacy_id.toString() !== requestedPharmacyId.toString())
  ) {
    return errorResponse(res, "You can only manage your own pharmacy", 403, "WRONG_PHARMACY");
  }
  next();
};

module.exports = { protect, optionalAuth, authorize, ownHospitalOnly, ownPharmacyOnly, getBearerToken, getAuthToken };

