// Explicit operator/cron entry point. Does not run at web-server startup.
require("dotenv").config();
const mongoose = require("mongoose"),
  crypto = require("crypto");
const Source = require("../models/CatalogSource"),
  Job = require("../models/CatalogImport"),
  { run } = require("../services/catalogImportService");
async function main() {
  if (process.env.CATALOG_SYNC_ENABLED !== "true")
    throw Error("Synchronization is disabled");
  await mongoose.connect(process.env.MONGO_URI, { autoIndex: false });
  const source = await Source.findOne({
    key: process.env.CATALOG_SOURCE_KEY,
    authorized: true,
    syncAllowed: true,
  });
  if (!source) throw Error("Authorized source not configured");
  let job = await Job.findOne({
    sourceKey: source.key,
    mode: "feed",
    status: { $in: ["preview", "paused", "failed"] },
  }).sort({ createdAt: -1 });
  if (!job) {
    if (
      await Job.exists({
        sourceKey: source.key,
        mode: "feed",
        status: "running",
      })
    )
      throw Error("An import is already running");
    job = await Job.create({
      publicId: crypto.randomUUID(),
      sourceKey: source.key,
      actor: source.createdBy,
      mode: "feed",
    });
  }
  for (let i = 0; i < 1000 && job.status !== "completed"; i++) {
    job = await run(job.publicId);
    console.log(
      `Processed ${job.processed}; inserted ${job.inserted}; updated ${job.updated}`,
    );
  }
}
if (require.main === module)
  main()
    .catch(() => {
      console.error(
        "Licensed synchronization stopped. Review configuration and job status in admin.",
      );
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
