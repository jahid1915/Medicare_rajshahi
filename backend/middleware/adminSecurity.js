const User = require('../models/User');
const { errorResponse } = require('../utils/responseHelper');
exports.adminSession = (req, res, next) => {
  if (!req.auth?.isAdmin) return errorResponse(res, 'Sign in through the admin portal', 401, 'ADMIN_SESSION_REQUIRED');
  next();
};
exports.passwordChanged = (req, res, next) => {
  if (req.user.must_change_password) return errorResponse(res, 'Change your temporary password first', 403, 'PASSWORD_CHANGE_REQUIRED');
  next();
};
exports.reauthenticate = async (req, res, next) => {
  try {
    if (typeof req.body.currentPassword !== 'string' || req.body.currentPassword.length > 72) return errorResponse(res, 'Current password required', 422);
    if (typeof req.body.reason !== 'string' || req.body.reason.trim().length < 10 || req.body.reason.length > 500) return errorResponse(res, 'A reason of 10–500 characters is required', 422);
    const user = await User.findById(req.user._id).select('+password');
    if (!user || !await user.comparePassword(req.body.currentPassword)) return errorResponse(res, 'Reauthentication failed', 401);
    next();
  } catch (error) { next(error); }
};
