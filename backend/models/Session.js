const mongoose = require("mongoose");

const sessionSchema = new mongoose.Schema(
  {
    session_id: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    role: {
      type: String,
      required: true,
      index: true
    },
    refresh_token_hash: {
      type: String,
      required: true
    },
    ip_address: {
      type: String,
      trim: true
    },
    user_agent: {
      type: String,
      trim: true
    },
    last_activity_at: {
      type: Date,
      default: Date.now
    },
    expires_at: {
      type: Date,
      required: true
    },
    is_revoked: {
      type: Boolean,
      default: false,
      index: true
    },
    revoked_at: {
      type: Date,
      default: null
    },
    revocation_reason: {
      type: String,
      trim: true,
      default: null
    },
    is_admin_session: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

// TTL index: automatically purge expired sessions from MongoDB
sessionSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("Session", sessionSchema);

