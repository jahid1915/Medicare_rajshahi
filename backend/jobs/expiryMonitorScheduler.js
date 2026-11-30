const crypto = require("crypto");
const mongoose = require("mongoose");
const SchedulerLock = require("../models/SchedulerLock");
const { runExpiryMonitorSweep } = require("../services/expiryMonitorService");
const { toDhakaCalendarDate } = require("../utils/expiryUtils");

const JOB_NAME = "pharmacy_daily_expiry_monitor";
const INSTANCE_ID = `worker_${process.pid}_${crypto.randomBytes(3).toString("hex")}`;

let sweepTimer = null;
let midnightTimer = null;

/**
 * Execute one sweep safely behind a distributed MongoDB SchedulerLock so
 * competing server instances never duplicate notifications or race.
 */
async function triggerLockedExpirySweep(options = {}) {
  if (mongoose.connection.readyState !== 1) {
    return { skipped: true, reason: "db_not_connected" };
  }

  const now = new Date();
  const lockLeaseMs = 10 * 60 * 1000; // 10 minutes lease

  try {
    const lock = await SchedulerLock.findOneAndUpdate(
      {
        jobName: JOB_NAME,
        $or: [{ lockedUntil: { $lte: now } }, { instanceId: INSTANCE_ID }]
      },
      {
        $set: {
          lockedUntil: new Date(now.getTime() + lockLeaseMs),
          instanceId: INSTANCE_ID
        }
      },
      { upsert: true, new: true }
    );

    if (!lock || lock.instanceId !== INSTANCE_ID) {
      return { skipped: true, reason: "locked_by_another_instance" };
    }
  } catch (err) {
    if (err.code === 11000) {
      return { skipped: true, reason: "lock_contention" };
    }
    throw err;
  }

  try {
    const summary = await runExpiryMonitorSweep(options);
    await SchedulerLock.updateOne(
      { jobName: JOB_NAME },
      {
        $set: {
          lockedUntil: new Date(), // release lock immediately upon completion
          lastRunAt: new Date(),
          lastSummary: summary
        }
      }
    );
    return { skipped: false, summary };
  } catch (err) {
    await SchedulerLock.updateOne(
      { jobName: JOB_NAME },
      { $set: { lockedUntil: new Date() } }
    ).catch(() => {});
    console.error("[ExpiryScheduler Error]:", err.message);
    return { skipped: false, error: err.message };
  }
}

/**
 * Calculate milliseconds until next 00:05 Asia/Dhaka daily run.
 */
function msUntilNextDhakaRun() {
  const now = new Date();
  const todayDhakaMidnightUTC = toDhakaCalendarDate(now);
  // Asia/Dhaka is UTC+6, so 00:05 Asia/Dhaka is 18:05 UTC of the prior day or +24h
  let nextRunUtc = todayDhakaMidnightUTC.getTime() - 6 * 3600 * 1000 + 5 * 60 * 1000;
  if (nextRunUtc <= now.getTime()) {
    nextRunUtc += 86400000;
  }
  return Math.max(60000, nextRunUtc - now.getTime());
}

/**
 * Start background scheduler when main API server boots.
 * Recovers missed milestones right after boot, schedules daily Asia/Dhaka midnight runs,
 * and polls lightly every 6 hours to survive platform sleep/restart cycles.
 */
function startExpiryMonitorScheduler() {
  if (process.env.DISABLE_EXPIRY_SCHEDULER === "true") return;

  // Initial wake-up sweep 12 seconds after server starts (non-blocking)
  const bootTimer = setTimeout(() => {
    triggerLockedExpirySweep()
      .then((res) => {
        if (!res.skipped && res.summary?.createdNotifications > 0) {
          console.log("[ExpiryScheduler] Boot sweep generated alerts:", res.summary);
        }
      })
      .catch(() => {});
  }, 12000);
  bootTimer.unref();

  // Periodic sweep every 6 hours (handles Render free-tier sleep/wake recovery)
  if (!sweepTimer) {
    sweepTimer = setInterval(() => {
      triggerLockedExpirySweep().catch(() => {});
    }, 6 * 60 * 60 * 1000);
    sweepTimer.unref();
  }

  // Exact Asia/Dhaka 00:05 daily schedule
  const scheduleDaily = () => {
    if (midnightTimer) clearTimeout(midnightTimer);
    midnightTimer = setTimeout(() => {
      triggerLockedExpirySweep().finally(scheduleDaily);
    }, msUntilNextDhakaRun());
    midnightTimer.unref();
  };
  scheduleDaily();
}

function stopExpiryMonitorScheduler() {
  if (sweepTimer) {
    clearInterval(sweepTimer);
    sweepTimer = null;
  }
  if (midnightTimer) {
    clearTimeout(midnightTimer);
    midnightTimer = null;
  }
}

module.exports = {
  triggerLockedExpirySweep,
  startExpiryMonitorScheduler,
  stopExpiryMonitorScheduler
};
