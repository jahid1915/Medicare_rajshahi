const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CatalogImport",
      required: true,
    },
    index: { type: Number, required: true },
    data: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
);
schema.index({ job: 1, index: 1 }, { unique: true });
module.exports = mongoose.model("CatalogImportRow", schema);
