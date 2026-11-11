const mongoose = require("mongoose");

const accountInventorySchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    unique: true,
    index: true
  },
  account_identifier: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  email: {
    type: String,
    lowercase: true,
    trim: true,
    sparse: true,
    index: true
  },
  phone: {
    type: String,
    trim: true,
    sparse: true,
    index: true
  },
  admin_username: {
    type: String,
    uppercase: true,
    trim: true,
    sparse: true
  },
  name: {
    type: String,
    trim: true,
    default: "User"
  },
  role: {
    type: String,
    enum: [
      "patient",
      "doctor",
      "specialist_doctor",
      "pharmacy_owner",
      "pharmacist",
      "hospital_admin",
      "hospital_management",
      "nurse",
      "lab_tech",
      "radiology_tech",
      "receptionist",
      "ambulance_op",
      "researcher",
      "compliance_auditor",
      "super_admin"
    ],
    default: "patient",
    index: true
  },
  status: {
    type: String,
    enum: ["active", "inactive", "suspended"],
    default: "active",
    index: true
  },
  is_active: {
    type: Boolean,
    default: true
  },
  is_verified: {
    type: Boolean,
    default: false
  },
  registered_at: {
    type: Date,
    required: true,
    index: true
  },
  last_login: {
    type: Date
  },
  last_password_change: {
    type: Date
  },
  last_event: {
    type: String,
    default: "ACCOUNT_REGISTERED"
  },
  event_history: [
    {
      event: { type: String, required: true },
      timestamp: { type: Date, default: Date.now },
      actor_role: { type: String, default: "system" },
      detail: { type: String }
    }
  ],
  organization: {
    hospital_id: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital" },
    pharmacy_id: { type: mongoose.Schema.Types.ObjectId, ref: "Pharmacy" }
  }
}, {
  timestamps: true
});

// Compound indexes for administrative querying and filtering
accountInventorySchema.index({ role: 1, status: 1 });
accountInventorySchema.index({ registered_at: -1 });

// Ensure credentials, tokens, or hashes are strictly never added or serialized
accountInventorySchema.methods.toJSON = function() {
  const obj = this.toObject();
  delete obj.password;
  delete obj.password_hash;
  delete obj.token;
  delete obj.otp;
  delete obj.otp_hash;
  delete obj.jwt_secret;
  return obj;
};

module.exports = mongoose.model("AccountInventory", accountInventorySchema);
