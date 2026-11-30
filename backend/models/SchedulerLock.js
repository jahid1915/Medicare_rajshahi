const mongoose = require("mongoose");

const schedulerLockSchema = new mongoose.Schema({
  jobName: { type: String, required: true, unique: true },
  lockedUntil: { type: Date, required: true },
  instanceId: { type: String, required: true },
  lastRunAt: { type: Date, default: null },
  lastSummary: { type: mongoose.Schema.Types.Mixed, default: null }
});

module.exports = mongoose.model("SchedulerLock", schedulerLockSchema);
