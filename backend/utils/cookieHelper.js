/**
 * Niramoy Security Cookie Helper
 * Provides production-grade HttpOnly, SameSite, Secure cookie configurations
 */

const isProduction = process.env.NODE_ENV === "production";

const getAuthCookieOptions = (customMaxAge) => ({
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  maxAge: customMaxAge || 7 * 24 * 60 * 60 * 1000, // 7 days default
  path: "/"
});

const getClearCookieOptions = () => ({
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  path: "/"
});

const setAuthCookie = (res, token, customMaxAge) => {
  if (res && typeof res.cookie === "function") {
    res.cookie("niramoy_jwt", token, getAuthCookieOptions(customMaxAge));
  }
};

const clearAuthCookie = (res) => {
  if (res && typeof res.clearCookie === "function") {
    res.clearCookie("niramoy_jwt", getClearCookieOptions());
    res.clearCookie("token", getClearCookieOptions());
  }
};

module.exports = {
  getAuthCookieOptions,
  getClearCookieOptions,
  setAuthCookie,
  clearAuthCookie
};

