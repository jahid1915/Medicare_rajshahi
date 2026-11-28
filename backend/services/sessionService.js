const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const Session = require("../models/Session");
const User = require("../models/User");

const HASH_ALGO = "sha256";
const DEFAULT_REFRESH_EXPIRY_DAYS = 7;
const ACCESS_TOKEN_EXPIRY = process.env.JWT_EXPIRES_IN || "1h";
const ADMIN_ACCESS_TOKEN_EXPIRY = process.env.ADMIN_TOKEN_EXPIRES_IN || "4h";

function hashToken(token) {
  return crypto.createHash(HASH_ALGO).update(String(token).trim()).digest("hex");
}

function generateRandomToken(bytes = 40) {
  return crypto.randomBytes(bytes).toString("hex");
}

function generateAccessToken(payload, isAdmin = false) {
  const expiresIn = isAdmin ? ADMIN_ACCESS_TOKEN_EXPIRY : ACCESS_TOKEN_EXPIRY;
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });
}

/**
 * Create a new independent session for a user (tab or device bound)
 */
async function createSession({ userId, role, ipAddress, userAgent, isAdmin = false, sessionVersion = 0 }) {
  const sessionId = crypto.randomUUID();
  const refreshToken = generateRandomToken(40);
  const refreshTokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + DEFAULT_REFRESH_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

  const jwtPayload = {
    id: userId.toString(),
    _id: userId.toString(),
    role,
    sessionId,
    isAdmin: !!isAdmin,
    sessionVersion: Number(sessionVersion) || 0
  };

  const accessToken = generateAccessToken(jwtPayload, isAdmin);

  const session = await Session.create({
    session_id: sessionId,
    user_id: userId,
    role,
    refresh_token_hash: refreshTokenHash,
    ip_address: ipAddress || null,
    user_agent: userAgent || null,
    expires_at: expiresAt,
    is_admin_session: !!isAdmin,
    last_activity_at: new Date()
  });

  return {
    sessionId,
    accessToken,
    refreshToken,
    expiresAt,
    session
  };
}

/**
 * Verify refresh token and rotate with new access token & refresh token
 * Implements reuse detection: if a revoked or outdated token is supplied, revoke the session.
 */
async function verifyAndRefreshSession({ sessionId, refreshToken, ipAddress, userAgent }) {
  if (!sessionId || !refreshToken) {
    const err = new Error("Session ID and Refresh Token are required for session refresh");
    err.code = "INVALID_SESSION_CREDENTIALS";
    err.statusCode = 401;
    throw err;
  }

  const session = await Session.findOne({ session_id: sessionId });
  if (!session) {
    const err = new Error("Session not found or has expired");
    err.code = "SESSION_NOT_FOUND";
    err.statusCode = 401;
    throw err;
  }

  if (session.is_revoked) {
    const err = new Error(`Session has been revoked (${session.revocation_reason || "Revoked"})`);
    err.code = "SESSION_REVOKED";
    err.statusCode = 401;
    throw err;
  }

  if (session.expires_at < new Date()) {
    const err = new Error("Session has expired. Please log in again.");
    err.code = "SESSION_EXPIRED";
    err.statusCode = 401;
    throw err;
  }

  // Validate refresh token hash
  const incomingHash = hashToken(refreshToken);
  if (session.refresh_token_hash !== incomingHash) {
    // REUSE DETECTION / BREACH WARNING: Revoke immediately!
    session.is_revoked = true;
    session.revoked_at = new Date();
    session.revocation_reason = "TOKEN_REUSE_DETECTED";
    await session.save();

    const err = new Error("Security Alert: Invalid refresh token. Session has been revoked.");
    err.code = "TOKEN_REUSE_DETECTED";
    err.statusCode = 401;
    throw err;
  }

  // Check user still active
  const user = await User.findById(session.user_id).select("is_active role name email admin_session_version").lean();
  if (!user || !user.is_active) {
    session.is_revoked = true;
    session.revoked_at = new Date();
    session.revocation_reason = "USER_INACTIVE";
    await session.save();

    const err = new Error("User account is inactive or deleted");
    err.code = "ACCOUNT_DISABLED";
    err.statusCode = 403;
    throw err;
  }

  // Rotate refresh token
  const newRefreshToken = generateRandomToken(40);
  const newRefreshTokenHash = hashToken(newRefreshToken);
  const newExpiresAt = new Date(Date.now() + DEFAULT_REFRESH_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

  session.refresh_token_hash = newRefreshTokenHash;
  session.expires_at = newExpiresAt;
  session.last_activity_at = new Date();
  if (ipAddress) session.ip_address = ipAddress;
  if (userAgent) session.user_agent = userAgent;
  await session.save();

  const jwtPayload = {
    id: user._id.toString(),
    _id: user._id.toString(),
    role: user.role,
    sessionId: session.session_id,
    isAdmin: session.is_admin_session,
    sessionVersion: user.admin_session_version || 0
  };

  const newAccessToken = generateAccessToken(jwtPayload, session.is_admin_session);

  return {
    sessionId: session.session_id,
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    expiresAt: newExpiresAt
  };
}

/**
 * Revoke a single specific session (tab logout)
 */
async function revokeSession(sessionId, reason = "USER_LOGOUT") {
  if (!sessionId) return null;
  return Session.findOneAndUpdate(
    { session_id: sessionId, is_revoked: false },
    {
      $set: {
        is_revoked: true,
        revoked_at: new Date(),
        revocation_reason: reason
      }
    },
    { new: true }
  );
}

/**
 * Global logout: Revoke all active sessions for a user (e.g. password change)
 */
async function revokeAllUserSessions(userId, reason = "GLOBAL_REVOCATION") {
  if (!userId) return null;
  return Session.updateMany(
    { user_id: userId, is_revoked: false },
    {
      $set: {
        is_revoked: true,
        revoked_at: new Date(),
        revocation_reason: reason
      }
    }
  );
}

/**
 * Validate that a session is currently active and not revoked
 */
async function validateSession(sessionId) {
  if (!sessionId) return null;
  const session = await Session.findOne({ session_id: sessionId }).lean();
  if (!session) return null;
  if (session.is_revoked) return null;
  if (session.expires_at < new Date()) return null;
  return session;
}

/**
 * Get all active sessions for a user
 */
async function getUserActiveSessions(userId) {
  return Session.find({
    user_id: userId,
    is_revoked: false,
    expires_at: { $gt: new Date() }
  })
    .sort({ last_activity_at: -1 })
    .lean();
}

module.exports = {
  createSession,
  verifyAndRefreshSession,
  revokeSession,
  revokeAllUserSessions,
  validateSession,
  getUserActiveSessions,
  hashToken
};

