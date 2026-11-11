const mongoose = require("mongoose");
const AccountInventory = require("../models/AccountInventory");
const User = require("../models/User");
const { triggerBackgroundPasswordsSync, syncPasswordsMarkdownFile } = require("./passwordsFileSync");

/**
 * Derives a primary account identifier from user attributes
 */
function getPrimaryIdentifier(user) {
  if (user.email && user.email.trim()) return user.email.trim().toLowerCase();
  if (user.phone && user.phone.trim()) return user.phone.trim();
  if (user.admin_username && user.admin_username.trim()) return user.admin_username.trim().toUpperCase();
  return String(user._id);
}

/**
 * Record or update an account in the AccountInventory.
 * Guaranteed idempotent and never stores credentials.
 */
async function recordAccount({ user, event = "ACCOUNT_REGISTERED", actorRole = "system", detail = "", session = null }) {
  if (!user || !user._id) return null;

  try {
    const identifier = getPrimaryIdentifier(user);
    const registeredAt = user.createdAt || new Date();
    const status = user.is_active === false ? "inactive" : "active";

    const updateDoc = {
      $set: {
        account_identifier: identifier,
        email: user.email ? user.email.trim().toLowerCase() : undefined,
        phone: user.phone ? user.phone.trim() : undefined,
        admin_username: user.admin_username ? user.admin_username.trim().toUpperCase() : undefined,
        name: user.name || "User",
        role: user.role || "patient",
        status,
        is_active: user.is_active !== false,
        is_verified: !!user.is_verified,
        last_event: event,
        organization: {
          hospital_id: user.hospital_id || undefined,
          pharmacy_id: user.pharmacy_id || undefined
        }
      },
      $setOnInsert: {
        registered_at: registeredAt
      },
      $push: {
        event_history: {
          $each: [{
            event,
            timestamp: new Date(),
            actor_role: actorRole,
            detail: String(detail).slice(0, 500)
          }],
          $slice: -50 // retain last 50 audit events per account
        }
      }
    };

    if (user.last_login) {
      updateDoc.$set.last_login = user.last_login;
    }

    const options = { upsert: true, new: true, setDefaultsOnInsert: true };
    if (session) options.session = session;

    const inventoryRecord = await AccountInventory.findOneAndUpdate(
      { user_id: user._id },
      updateDoc,
      options
    );

    return inventoryRecord;
  } catch (err) {
    // Log error securely without printing user credentials or object details
    console.warn(`[AccountInventory] Notice: Inventory update failed for user id ${user._id}: ${err.message}`);
    return null;
  }
}

/**
 * Record a password modification event (reset or update) without logging passwords
 */
/**
 * Record a password modification event (reset or update) without logging passwords
 */
async function recordPasswordChange({ userId, event = "PASSWORD_CHANGED", actorRole = "user", detail = "Password successfully modified" }) {
  if (!userId) return null;

  try {
    const existing = await AccountInventory.findOne({ user_id: userId });
    if (!existing) {
      const user = await User.findById(userId);
      if (user) {
        await recordAccount({ user, event, actorRole, detail });
      }
    }

    return await AccountInventory.findOneAndUpdate(
      { user_id: userId },
      {
        $set: {
          last_password_change: new Date(),
          last_event: event
        },
        $push: {
          event_history: {
            $each: [{
              event,
              timestamp: new Date(),
              actor_role: actorRole,
              detail: String(detail).slice(0, 500)
            }],
            $slice: -50
          }
        }
      },
      { new: true }
    );
  } catch (err) {
    console.warn(`[AccountInventory] Notice: Password change event recording failed for ${userId}: ${err.message}`);
    return null;
  }
}

/**
 * Record account status change (activation / deactivation / suspension)
 */
async function recordStatusChange({ userId, isActive, actorRole = "super_admin", detail = "" }) {
  if (!userId) return null;

  try {
    const existing = await AccountInventory.findOne({ user_id: userId });
    if (!existing) {
      const user = await User.findById(userId);
      if (user) {
        await recordAccount({ user, event: isActive ? "ACCOUNT_ACTIVATED" : "ACCOUNT_DEACTIVATED", actorRole, detail });
      }
    }

    const status = isActive ? "active" : "inactive";
    return await AccountInventory.findOneAndUpdate(
      { user_id: userId },
      {
        $set: {
          is_active: !!isActive,
          status,
          last_event: isActive ? "ACCOUNT_ACTIVATED" : "ACCOUNT_DEACTIVATED"
        },
        $push: {
          event_history: {
            $each: [{
              event: isActive ? "ACCOUNT_ACTIVATED" : "ACCOUNT_DEACTIVATED",
              timestamp: new Date(),
              actor_role: actorRole,
              detail: String(detail || (isActive ? "Account activated" : "Account deactivated")).slice(0, 500)
            }],
            $slice: -50
          }
        }
      },
      { new: true }
    );
  } catch (err) {
    console.warn(`[AccountInventory] Notice: Status change event recording failed for ${userId}: ${err.message}`);
    return null;
  }
}

/**
 * Record account deletion/removal from active system
 */
async function recordAccountDeletion({ userId, actorRole = "super_admin", detail = "Account deleted" }) {
  if (!userId) return null;

  try {
    return await AccountInventory.findOneAndUpdate(
      { user_id: userId },
      {
        $set: {
          is_active: false,
          status: "inactive",
          last_event: "ACCOUNT_DELETED"
        },
        $push: {
          event_history: {
            $each: [{
              event: "ACCOUNT_DELETED",
              timestamp: new Date(),
              actor_role: actorRole,
              detail: String(detail).slice(0, 500)
            }],
            $slice: -50
          }
        }
      },
      { new: true }
    );
  } catch (err) {
    console.warn(`[AccountInventory] Notice: Account deletion event recording failed for ${userId}: ${err.message}`);
    return null;
  }
}

/**
 * Discovers and synchronizes all existing accounts from the actual User database collection.
 * No mocked or fabricated data; executes safely with batching.
 */
async function syncExistingAccounts() {
  const batchSize = 100;
  let syncedCount = 0;
  let totalUsers = 0;

  try {
    totalUsers = await User.countDocuments();
    const cursor = User.find().lean().cursor({ batchSize });

    for await (const user of cursor) {
      await recordAccount({
        user,
        event: "DATABASE_DISCOVERY_SYNC",
        actorRole: "system",
        detail: "Discovered and cataloged from existing database collection"
      });
      syncedCount++;
    }

    return { success: true, syncedCount, totalUsers };
  } catch (err) {
    console.warn(`[AccountInventory] Discovery sync encountered an issue: ${err.message}`);
    return { success: false, syncedCount, totalUsers, error: err.message };
  }
}

module.exports = {
  getPrimaryIdentifier,
  recordAccount,
  recordPasswordChange,
  recordStatusChange,
  recordAccountDeletion,
  syncExistingAccounts
};
