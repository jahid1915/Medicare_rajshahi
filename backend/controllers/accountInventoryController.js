const AccountInventory = require("../models/AccountInventory");
const AuditLog = require("../models/AuditLog");
const { syncExistingAccounts } = require("../services/accountInventoryService");
const { successResponse, errorResponse, paginatedResponse } = require("../utils/responseHelper");
const { csvCell } = require("../utils/finance");

// Safe projection: strictly excludes any credentials, hashes, secrets, or OTPs
const SAFE_INVENTORY_PROJECTION = [
  "user_id",
  "account_identifier",
  "email",
  "phone",
  "admin_username",
  "name",
  "role",
  "status",
  "is_active",
  "is_verified",
  "registered_at",
  "last_login",
  "last_password_change",
  "last_event",
  "organization",
  "createdAt"
].join(" ");

/**
 * GET /api/admin/account-inventory
 * Secure, paginated, RBAC-protected account inventory listing
 */
exports.getInventory = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const { search, role, status, startDate, endDate } = req.query;
    const filter = {};

    if (role && typeof role === "string") {
      filter.role = role.trim();
    }

    if (status && typeof status === "string") {
      if (status === "active") filter.is_active = true;
      else if (status === "inactive") filter.is_active = false;
      else filter.status = status.trim();
    }

    if (search && typeof search === "string" && search.trim()) {
      const term = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { account_identifier: { $regex: term, $options: "i" } },
        { name: { $regex: term, $options: "i" } },
        { email: { $regex: term, $options: "i" } },
        { phone: { $regex: term, $options: "i" } },
        { admin_username: { $regex: term, $options: "i" } }
      ];
    }

    if (startDate || endDate) {
      filter.registered_at = {};
      if (startDate) filter.registered_at.$gte = new Date(startDate);
      if (endDate) filter.registered_at.$lte = new Date(endDate + "T23:59:59.999Z");
    }

    const [records, total] = await Promise.all([
      AccountInventory.find(filter)
        .select(SAFE_INVENTORY_PROJECTION)
        .sort({ registered_at: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AccountInventory.countDocuments(filter)
    ]);

    // Sanitize records ensuring no sensitive properties are exposed
    const sanitized = records.map(rec => {
      delete rec.password;
      delete rec.password_hash;
      delete rec.otp;
      delete rec.otp_hash;
      delete rec.token;
      return rec;
    });

    return paginatedResponse(res, sanitized, total, page, limit, "Account inventory retrieved successfully");
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/admin/account-inventory/sync
 * Administrative discovery and inventory synchronization from the database
 */
exports.syncInventory = async (req, res, next) => {
  try {
    const result = await syncExistingAccounts();

    await AuditLog.create({
      actor_id: req.user._id,
      actor_name: req.user.name,
      actor_role: req.user.role,
      action: "ADMIN_ACCOUNT_INVENTORY_SYNC",
      detail: `Synchronized ${result.syncedCount} of ${result.totalUsers} accounts into secure inventory`
    });

    return successResponse(res, result, `Inventory synchronization complete: ${result.syncedCount} accounts synchronized.`);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/admin/account-inventory/export
 * Secure administrative CSV export with formula injection prevention
 */
exports.exportInventory = async (req, res, next) => {
  try {
    const { role, status, startDate, endDate } = req.query;
    const filter = {};

    if (role && typeof role === "string") filter.role = role.trim();
    if (status && typeof status === "string") {
      if (status === "active") filter.is_active = true;
      else if (status === "inactive") filter.is_active = false;
      else filter.status = status.trim();
    }

    if (startDate || endDate) {
      filter.registered_at = {};
      if (startDate) filter.registered_at.$gte = new Date(startDate);
      if (endDate) filter.registered_at.$lte = new Date(endDate + "T23:59:59.999Z");
    }

    // Maximum export limit: 5,000 records
    const records = await AccountInventory.find(filter)
      .select("user_id account_identifier name email phone admin_username role status is_active is_verified registered_at last_login last_password_change last_event")
      .sort({ registered_at: -1 })
      .limit(5001)
      .lean();

    if (records.length > 5000) {
      return errorResponse(res, "Export exceeds 5,000 records. Please refine your date range or filters.", 400);
    }

    const headers = [
      "user_id",
      "account_identifier",
      "name",
      "email",
      "phone",
      "admin_username",
      "role",
      "status",
      "is_active",
      "is_verified",
      "registered_at",
      "last_login",
      "last_password_change",
      "last_event"
    ];

    const stamp = new Date().toISOString();
    const rows = [
      ["generatedAt", "reportType", ...headers],
      ...records.map(rec => [
        stamp,
        "Niramoy_Account_Inventory",
        rec.user_id ? String(rec.user_id) : "",
        rec.account_identifier || "",
        rec.name || "",
        rec.email || "",
        rec.phone || "",
        rec.admin_username || "",
        rec.role || "",
        rec.status || "",
        rec.is_active ? "true" : "false",
        rec.is_verified ? "true" : "false",
        rec.registered_at ? rec.registered_at.toISOString() : "",
        rec.last_login ? rec.last_login.toISOString() : "",
        rec.last_password_change ? rec.last_password_change.toISOString() : "",
        rec.last_event || ""
      ])
    ];

    const csvContent = rows
      .map(row => row.map(csvCell).join(","))
      .join("\r\n");

    await AuditLog.create({
      actor_id: req.user._id,
      actor_name: req.user.name,
      actor_role: req.user.role,
      action: "ADMIN_ACCOUNT_INVENTORY_EXPORTED",
      detail: `Exported ${records.length} account inventory records to CSV`
    });

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="niramoy-account-inventory-${Date.now()}.csv"`);
    return res.send(csvContent);
  } catch (err) {
    next(err);
  }
};
