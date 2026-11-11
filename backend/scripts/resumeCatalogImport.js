// Optional operator command for large staged imports beyond HTTP rate limits.
require("dotenv").config();
const mongoose = require("mongoose"),
  Job = require("../models/CatalogImport"),
  { run } = require("../services/catalogImportService");
async function main() {
  const publicId = process.argv[2];
  if (!/^[a-f\d-]{36}$/i.test(publicId || ""))
    throw Error("A staged import UUID is required");
  await mongoose.connect(process.env.MONGO_URI, { autoIndex: false });
  let job = await Job.findOne({ publicId });
  if (!job) throw Error("Import not found");
  for (let i = 0; i < 1000 && job.status !== "completed"; i++) {
    job = await run(publicId);
    console.log(
      `Processed ${job.processed}; new ${job.inserted}; updated ${job.updated}`,
    );
  }
  if (job.status !== "completed")
    throw Error("Chunk limit reached; resume the same job to continue");
}
if (require.main === module)
  main()
    .catch(() => {
      console.error(
        "Import stopped; inspect the staged job and source authorization before retrying.",
      );
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
